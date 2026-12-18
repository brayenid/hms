const autoBind = require('auto-bind')
const fs = require('fs')
const path = require('path')
const { getSystemConfig, saveSystemConfig } = require('../../globals/system-config')
const { reloadScheduler } = require('../../globals/scheduler')
const {
  BACKUP_DIR,
  backupDb,
  listBackups,
  getBackupFilePath,
  deleteBackupFile,
  validateBackupFile,
  restoreDb,
  restoreDbFromFilePath
} = require('../../globals/backuppg')
const LogService = require('../../services/LogService')
const { pool } = require('../../db/pool')
const idgenerator = require('../../globals/idgenerator')
const TransactionService = require('../../services/TransactionService')

const isDevEnv = () => (process.env.NODE_ENV || '').trim().toLowerCase() === 'dev'

class BackupController {
  constructor() {
    this.logService = new LogService()
    autoBind(this)
  }

  async getConfig(req, res) {
    try {
      const config = getSystemConfig()
      const backups = listBackups(BACKUP_DIR)
      return res.status(200).json({
        status: 'success',
        data: { config, backups }
      })
    } catch (error) {
      return res.status(400).json({
        status: 'fail',
        message: error.message
      })
    }
  }

  async updateConfig(req, res) {
    const { id: adminId } = req.session.user
    try {
      const updated = saveSystemConfig(req.body)
      reloadScheduler()
      try {
        await this.logService.addLog(
          `Perubahan konfigurasi backup (${updated.backupEnabled ? 'Aktif' : 'Nonaktif'}, ${updated.backupFrequency} ${updated.backupTime}, retensi ${updated.backupRetentionDays} hari)`,
          adminId
        )
      } catch (_) {}

      return res.status(200).json({
        status: 'success',
        message: 'Konfigurasi backup & retensi berhasil disimpan',
        data: updated
      })
    } catch (error) {
      return res.status(400).json({
        status: 'fail',
        message: error.message
      })
    }
  }

  async runManualBackup(req, res) {
    const { id: adminId } = req.session.user
    try {
      const cfg = getSystemConfig()
      const result = await backupDb(BACKUP_DIR, cfg.backupRetentionDays, adminId)
      return res.status(201).json({
        status: 'success',
        message: `Backup manual berhasil dibuat: ${result.fileName}`,
        data: result
      })
    } catch (error) {
      return res.status(400).json({
        status: 'fail',
        message: error.message
      })
    }
  }

  async downloadBackup(req, res) {
    try {
      const { fileName } = req.params
      const filePath = getBackupFilePath(fileName, BACKUP_DIR)
      return res.download(filePath, fileName)
    } catch (error) {
      return res.status(404).json({
        status: 'fail',
        message: error.message
      })
    }
  }

  async removeBackup(req, res) {
    const { id: adminId } = req.session.user
    try {
      const { fileName } = req.params
      await deleteBackupFile(fileName, adminId, BACKUP_DIR)
      return res.status(200).json({
        status: 'success',
        message: `File backup ${fileName} berhasil dihapus`
      })
    } catch (error) {
      return res.status(400).json({
        status: 'fail',
        message: error.message
      })
    }
  }

  async restoreBackup(req, res) {
    const { id: adminId } = req.session.user
    try {
      const { fileName } = req.params
      const result = await restoreDb(fileName, adminId, BACKUP_DIR)
      return res.status(200).json({
        status: 'success',
        message: `Database berhasil di-restore dari ${result.fileName}`
      })
    } catch (error) {
      return res.status(400).json({
        status: 'fail',
        message: error.message
      })
    }
  }

  async validateUpload(req, res) {
    const rawName = String(req.headers['x-backup-filename'] || req.query.fileName || 'uploaded.pgsql')
    const safeDisplay = path.basename(decodeURIComponent(rawName))

    if (!safeDisplay.toLowerCase().endsWith('.pgsql')) {
      return res.status(400).json({
        status: 'fail',
        message: 'Format file harus .pgsql (PostgreSQL custom dump)'
      })
    }

    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      return res.status(400).json({
        status: 'fail',
        message: 'File backup kosong atau tidak valid'
      })
    }

    if (!fs.existsSync(BACKUP_DIR)) {
      fs.mkdirSync(BACKUP_DIR, { recursive: true })
    }

    const tempPath = path.join(BACKUP_DIR, `_validate-${Date.now()}.pgsql`)
    try {
      fs.writeFileSync(tempPath, req.body)
      const result = await validateBackupFile(tempPath)
      return res.status(200).json({
        status: 'success',
        message: `Struktur file valid (${result.tableCount} tabel terdeteksi)`,
        data: result
      })
    } catch (error) {
      return res.status(400).json({
        status: 'fail',
        message: error.message
      })
    } finally {
      if (fs.existsSync(tempPath)) {
        try {
          fs.unlinkSync(tempPath)
        } catch (_) {}
      }
    }
  }

  async restoreUpload(req, res) {
    const { id: adminId } = req.session.user
    const rawName = String(req.headers['x-backup-filename'] || req.query.fileName || 'uploaded.pgsql')
    const safeDisplay = path.basename(rawName)

    if (!safeDisplay.toLowerCase().endsWith('.pgsql')) {
      return res.status(400).json({
        status: 'fail',
        message: 'Format file harus .pgsql (PostgreSQL custom dump)'
      })
    }

    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      return res.status(400).json({
        status: 'fail',
        message: 'File backup kosong atau tidak valid'
      })
    }

    if (!fs.existsSync(BACKUP_DIR)) {
      fs.mkdirSync(BACKUP_DIR, { recursive: true })
    }

    const tempPath = path.join(BACKUP_DIR, `_upload-${Date.now()}.pgsql`)
    try {
      fs.writeFileSync(tempPath, req.body)
      await restoreDbFromFilePath(tempPath, `upload:${safeDisplay}`, adminId)
      return res.status(200).json({
        status: 'success',
        message: `Database berhasil di-restore dari file unggahan (${safeDisplay})`
      })
    } catch (error) {
      return res.status(400).json({
        status: 'fail',
        message: error.message
      })
    } finally {
      if (fs.existsSync(tempPath)) {
        try {
          fs.unlinkSync(tempPath)
        } catch (_) {}
      }
    }
  }

  async formatDevData(req, res) {
    if (!isDevEnv()) {
      return res.status(403).json({
        status: 'fail',
        message: 'Fitur ini hanya tersedia pada mode development (NODE_ENV=dev)'
      })
    }

    const { id: adminId } = req.session.user
    try {
      await pool.query('BEGIN')
      await pool.query('DELETE FROM room_transaction_logs')
      await pool.query('DELETE FROM goods_sales')
      await pool.query('DELETE FROM settled_transactions')
      await pool.query('DELETE FROM cancelled_books')
      await pool.query('DELETE FROM bookings')
      await pool.query('UPDATE rooms SET cleaned = true, available = true')
      await pool.query('COMMIT')

      try {
        await this.logService.addLog('[DEV] Format seluruh data booking & transaksi', adminId)
      } catch (_) {}

      return res.status(200).json({
        status: 'success',
        message: 'Seluruh data booking & transaksi berhasil diformat (master data tetap aman).'
      })
    } catch (error) {
      await pool.query('ROLLBACK')
      return res.status(400).json({
        status: 'fail',
        message: `Gagal format data: ${error.message}`
      })
    }
  }

  async seedDevData(req, res) {
    if (!isDevEnv()) {
      return res.status(403).json({
        status: 'fail',
        message: 'Fitur ini hanya tersedia pada mode development (NODE_ENV=dev)'
      })
    }

    const { id: adminId } = req.session.user
    const txService = new TransactionService()

    const fmtYmd = (offsetDays) => {
      const d = new Date()
      d.setDate(d.getDate() + offsetDays)
      const y = d.getFullYear()
      const m = String(d.getMonth() + 1).padStart(2, '0')
      const day = String(d.getDate()).padStart(2, '0')
      return `${y}-${m}-${day}`
    }

    try {
      const roomsRes = await pool.query(`
        SELECT r.id, r.number, c.price
        FROM rooms r
        JOIN rooms_cat c ON r.category = c.id
        ORDER BY r.number ASC
        LIMIT 7
      `)
      if (roomsRes.rows.length < 3) {
        throw new Error('Minimal butuh 3 kamar di master data untuk menjalankan seed.')
      }

      let guestsRes = await pool.query('SELECT id, name FROM guests ORDER BY created_at DESC LIMIT 5')
      if (!guestsRes.rows.length) {
        const gid = `GUEST-${idgenerator(26)}`
        await pool.query(
          `INSERT INTO guests (id, identity_type, identity_number, name, gender, address, city, nationality, created_by, updated_by)
           VALUES ($1, 'KTP', '6407010101900001', 'Budi Santoso', 'male', 'Jl. Merdeka No. 10', 'Samarinda', 'Indonesia', $2, $2)`,
          [gid, adminId]
        )
        guestsRes = { rows: [{ id: gid, name: 'Budi Santoso' }] }
      }

      const rooms = roomsRes.rows
      const guests = guestsRes.rows
      const pickRoom = (i) => rooms[i % rooms.length]
      const pickGuest = (i) => guests[i % guests.length]

      const samples = [
        // 2 Reservasi (Check-In)
        { r: pickRoom(0), g: pickGuest(0), bookedBy: 'Andi Pratama', source: 'Pesan Langsung', s: 1, e: 3, ci: false, co: false, paidRatio: 0.5 },
        { r: pickRoom(1), g: pickGuest(1), bookedBy: 'Siti Rahma', source: 'Traveloka', s: 2, e: 4, ci: false, co: false, paidRatio: 1 },
        // 2 Sedang Menginap (Check-Out)
        { r: pickRoom(2), g: pickGuest(2), bookedBy: 'Rizky Hidayat', source: 'Agoda', s: -1, e: 1, ci: true, co: false, paidRatio: 1 },
        { r: pickRoom(3), g: pickGuest(3), bookedBy: 'Dewi Lestari', source: 'Booking.com', s: 0, e: 2, ci: true, co: false, paidRatio: 0.5 },
        // 3 Selesai (Transaksi / Invoice)
        { r: pickRoom(4), g: pickGuest(4), bookedBy: 'Hendra Wijaya', source: 'Pesan Langsung', s: -5, e: -3, ci: true, co: true, paidRatio: 1 },
        { r: pickRoom(5), g: pickGuest(0), bookedBy: 'Nadia Putri', source: 'Tiket.com', s: -4, e: -2, ci: true, co: true, paidRatio: 1 },
        { r: pickRoom(6), g: pickGuest(1), bookedBy: 'Fajar Nugroho', source: 'Traveloka', s: -3, e: -1, ci: true, co: true, paidRatio: 1 }
      ]

      await pool.query('BEGIN')
      for (const s of samples) {
        const bookId = idgenerator(40)
        const nights = Math.max(1, s.e - s.s)
        const totalRoom = Number(s.r.price || 300000) * nights
        const paid = Math.round(totalRoom * s.paidRatio)

        await pool.query(
          `INSERT INTO bookings (
            id, start_date, end_date, room, guest, booked_by, source,
            total_room, total_extra, total_fines, paid, deposit, discount,
            checked_in, checked_out, created_by, updated_by
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7,
            $8, 0, 0, $9, 0, 0,
            $10, $11, $12, $12
          )`,
          [bookId, fmtYmd(s.s), fmtYmd(s.e), s.r.id, s.g.id, s.bookedBy, s.source, totalRoom, paid, s.ci, s.co, adminId]
        )

        if (paid > 0) {
          await pool.query(
            'INSERT INTO room_transaction_logs (booking, paid) VALUES ($1, $2)',
            [bookId, paid]
          )
        }

        if (s.co) {
          await txService.addTransaction({
            bookingId: bookId,
            totalRoom,
            totalExtra: 0,
            totalFines: 0,
            totalSales: 0,
            discount: 0,
            admin: adminId
          })
        }
      }
      await pool.query('COMMIT')

      try {
        await this.logService.addLog('[DEV] Seed 7 data uji booking & transaksi', adminId)
      } catch (_) {}

      return res.status(201).json({
        status: 'success',
        message: 'Berhasil membuat 7 data uji (2 Check-In, 2 Menginap, 3 Invoice Selesai).'
      })
    } catch (error) {
      await pool.query('ROLLBACK')
      return res.status(400).json({
        status: 'fail',
        message: `Gagal seed data: ${error.message}`
      })
    }
  }
}

module.exports = BackupController
