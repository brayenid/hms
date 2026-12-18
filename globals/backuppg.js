const { db } = require('../globals/config')
const { exec } = require('child_process')
const { promisify } = require('util')
const fs = require('fs')
const path = require('path')
const LogService = require('../services/LogService')

const execAsync = promisify(exec)
const logService = new LogService()
const BACKUP_DIR = path.resolve(__dirname, '..', 'backup')

const getDbConnection = () => ({
  user: process.env.PGUSER || db.dev.user || 'postgres',
  password: process.env.PGPASSWORD || db.dev.password || '',
  host: process.env.PGHOST || 'localhost',
  port: process.env.PGPORT || '5432',
  database: process.env.PGDATABASE || 'hms'
})

const assertSafeFileName = (fileName) => {
  if (!fileName || typeof fileName !== 'string') {
    throw new Error('Nama file backup tidak valid')
  }
  const base = path.basename(fileName)
  if (base !== fileName || !base.endsWith('.pgsql') || !/^[a-zA-Z0-9._-]+$/.test(base)) {
    throw new Error('Nama file backup tidak diizinkan')
  }
  return base
}

const ensureBackupDir = (folder = BACKUP_DIR) => {
  if (!fs.existsSync(folder)) {
    fs.mkdirSync(folder, { recursive: true })
  }
}

const deleteOldBackups = async (folder = BACKUP_DIR, retentionDays = 7) => {
  ensureBackupDir(folder)
  const now = Date.now()
  const retentionMs = Math.max(Number(retentionDays) || 7, 1) * 24 * 60 * 60 * 1000

  const files = fs.readdirSync(folder).filter((f) => f.endsWith('.pgsql'))
  let deleted = 0

  for (const file of files) {
    const filePath = path.join(folder, file)
    const stat = fs.statSync(filePath)
    if (now - stat.mtimeMs >= retentionMs) {
      fs.unlinkSync(filePath)
      deleted += 1
      try {
        await logService.addLog(`File backup ${file} dihapus karena melebihi batas retensi (${retentionDays} hari).`, 'system')
      } catch (_) {}
    }
  }
  return deleted
}

const backupDb = async (folder = BACKUP_DIR, retentionDays = 7, actorId = 'system') => {
  ensureBackupDir(folder)
  await deleteOldBackups(folder, retentionDays)

  const conn = getDbConnection()
  const fileName = `hms-${Date.now()}.pgsql`
  const filePath = path.join(folder, fileName)

  const env = {
    ...process.env,
    PGPASSWORD: conn.password
  }

  const fullCommand = `pg_dump -U "${conn.user}" -h "${conn.host}" -p "${conn.port}" -F c -f "${filePath}" "${conn.database}"`

  try {
    await execAsync(fullCommand, { env })
    const stat = fs.statSync(filePath)
    try {
      await logService.addLog(`Backup database berhasil dibuat: ${fileName}`, actorId)
    } catch (_) {}
    return {
      fileName,
      sizeBytes: stat.size,
      createdAt: stat.mtime.toISOString()
    }
  } catch (error) {
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath)
      } catch (_) {}
    }
    try {
      await logService.addLog(`Error saat membuat backup: ${error.message}`, actorId)
    } catch (_) {}
    throw new Error(`Gagal membuat backup database: ${error.message}`)
  }
}

const listBackups = (folder = BACKUP_DIR) => {
  ensureBackupDir(folder)
  const files = fs.readdirSync(folder).filter((f) => f.endsWith('.pgsql'))
  return files
    .map((fileName) => {
      const filePath = path.join(folder, fileName)
      const stat = fs.statSync(filePath)
      return {
        fileName,
        sizeBytes: stat.size,
        createdAt: stat.mtime.toISOString()
      }
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
}

const getBackupFilePath = (fileName, folder = BACKUP_DIR) => {
  const safeName = assertSafeFileName(fileName)
  const filePath = path.join(folder, safeName)
  if (!fs.existsSync(filePath)) {
    throw new Error('File backup tidak ditemukan')
  }
  return filePath
}

const deleteBackupFile = async (fileName, actorId = 'system', folder = BACKUP_DIR) => {
  const filePath = getBackupFilePath(fileName, folder)
  fs.unlinkSync(filePath)
  try {
    await logService.addLog(`Penghapusan file backup: ${fileName}`, actorId)
  } catch (_) {}
}

const REQUIRED_HMS_TABLES = ['accounts', 'rooms', 'guests', 'bookings', 'transactions']

const validateBackupFile = async (filePath) => {
  if (!fs.existsSync(filePath)) {
    throw new Error('File backup tidak ditemukan')
  }

  // 1. Check PostgreSQL custom format magic header ("PGDMP")
  const fd = fs.openSync(filePath, 'r')
  const headerBuf = Buffer.alloc(5)
  try {
    fs.readSync(fd, headerBuf, 0, 5, 0)
  } finally {
    fs.closeSync(fd)
  }
  if (headerBuf.toString('ascii') !== 'PGDMP') {
    throw new Error('File bukan format backup PostgreSQL custom (.pgsql / PGDMP) yang valid')
  }

  // 2. Inspect archive Table of Contents with pg_restore --list (non-destructive)
  let stdout = ''
  try {
    const res = await execAsync(`pg_restore --list "${filePath}"`, { maxBuffer: 10 * 1024 * 1024 })
    stdout = res.stdout || ''
  } catch (error) {
    throw new Error(`Struktur arsip backup rusak atau tidak dapat dibaca: ${error.message}`)
  }

  // 3. Verify core HMS tables exist in the TOC
  const tableLines = stdout
    .split(/\r?\n/)
    .filter((line) => /\bTABLE\b/i.test(line) && !/\bTABLE DATA\b/i.test(line))

  const missingTables = REQUIRED_HMS_TABLES.filter((tbl) => {
    const re = new RegExp(`\\b${tbl}\\b`, 'i')
    return !tableLines.some((line) => re.test(line))
  })

  if (missingTables.length) {
    throw new Error(`Struktur database HMS tidak lengkap (tabel tidak ditemukan: ${missingTables.join(', ')})`)
  }

  return {
    valid: true,
    tableCount: tableLines.length
  }
}

const restoreDbFromFilePath = async (filePath, displayName, actorId = 'system') => {
  await validateBackupFile(filePath)
  const conn = getDbConnection()

  const env = {
    ...process.env,
    PGPASSWORD: conn.password
  }

  // --clean --if-exists drops existing objects before recreating; --no-owner/--no-privileges avoids role permission issues
  const fullCommand = `pg_restore -U "${conn.user}" -h "${conn.host}" -p "${conn.port}" --clean --if-exists --no-owner --no-privileges -d "${conn.database}" "${filePath}"`

  try {
    await execAsync(fullCommand, { env })
    try {
      await logService.addLog(`Restore database berhasil dari: ${displayName}`, actorId)
    } catch (_) {}
    return { fileName: displayName }
  } catch (error) {
    try {
      await logService.addLog(`Restore database (${displayName}) selesai dengan catatan: ${error.message.slice(0, 200)}`, actorId)
    } catch (_) {}
    throw new Error(`Restore database gagal: ${error.message}`)
  }
}

const restoreDb = async (fileName, actorId = 'system', folder = BACKUP_DIR) => {
  const filePath = getBackupFilePath(fileName, folder)
  return restoreDbFromFilePath(filePath, fileName, actorId)
}

module.exports = {
  BACKUP_DIR,
  backupDb,
  deleteOldBackups,
  listBackups,
  getBackupFilePath,
  deleteBackupFile,
  validateBackupFile,
  restoreDb,
  restoreDbFromFilePath
}
