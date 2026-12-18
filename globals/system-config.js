const fs = require('fs')
const path = require('path')

const CONFIG_PATH = path.join(__dirname, 'system-config.json')

const DEFAULT_CONFIG = {
  backupEnabled: true,
  backupFrequency: 'daily', // 'daily' | 'weekly' | 'monthly'
  backupTime: '15:00', // HH:mm
  backupDayOfWeek: 0, // 0 = Minggu .. 6 = Sabtu
  backupDayOfMonth: 1, // 1 .. 28
  backupRetentionDays: 7,
  logRetentionEnabled: true,
  logRetentionDays: 7
}

const getSystemConfig = () => {
  try {
    if (!fs.existsSync(CONFIG_PATH)) {
      fs.writeFileSync(CONFIG_PATH, JSON.stringify(DEFAULT_CONFIG, null, 2), 'utf8')
      return { ...DEFAULT_CONFIG }
    }
    const raw = fs.readFileSync(CONFIG_PATH, 'utf8')
    const parsed = JSON.parse(raw)
    return { ...DEFAULT_CONFIG, ...parsed }
  } catch (error) {
    return { ...DEFAULT_CONFIG }
  }
}

const saveSystemConfig = (incoming = {}) => {
  const current = getSystemConfig()

  const freq = ['daily', 'weekly', 'monthly'].includes(incoming.backupFrequency)
    ? incoming.backupFrequency
    : current.backupFrequency

  const timeMatch = typeof incoming.backupTime === 'string' && /^([01]\d|2[0-3]):([0-5]\d)$/.test(incoming.backupTime)
  const backupTime = timeMatch ? incoming.backupTime : current.backupTime

  const dow = Number.isInteger(Number(incoming.backupDayOfWeek))
    ? Math.min(Math.max(Number(incoming.backupDayOfWeek), 0), 6)
    : current.backupDayOfWeek

  const dom = Number.isInteger(Number(incoming.backupDayOfMonth))
    ? Math.min(Math.max(Number(incoming.backupDayOfMonth), 1), 28)
    : current.backupDayOfMonth

  const backupRetentionDays = Math.min(Math.max(parseInt(incoming.backupRetentionDays, 10) || current.backupRetentionDays, 1), 365)
  const logRetentionDays = Math.min(Math.max(parseInt(incoming.logRetentionDays, 10) || current.logRetentionDays, 1), 365)

  const next = {
    backupEnabled: typeof incoming.backupEnabled === 'boolean' ? incoming.backupEnabled : current.backupEnabled,
    backupFrequency: freq,
    backupTime,
    backupDayOfWeek: dow,
    backupDayOfMonth: dom,
    backupRetentionDays,
    logRetentionEnabled: typeof incoming.logRetentionEnabled === 'boolean' ? incoming.logRetentionEnabled : current.logRetentionEnabled,
    logRetentionDays
  }

  fs.writeFileSync(CONFIG_PATH, JSON.stringify(next, null, 2), 'utf8')
  return next
}

const buildBackupCron = (cfg) => {
  const [hourStr, minStr] = (cfg.backupTime || '15:00').split(':')
  const minute = parseInt(minStr, 10) || 0
  const hour = parseInt(hourStr, 10) || 0

  if (cfg.backupFrequency === 'weekly') {
    return `${minute} ${hour} * * ${cfg.backupDayOfWeek ?? 0}`
  }
  if (cfg.backupFrequency === 'monthly') {
    return `${minute} ${hour} ${cfg.backupDayOfMonth ?? 1} * *`
  }
  return `${minute} ${hour} * * *`
}

module.exports = {
  DEFAULT_CONFIG,
  getSystemConfig,
  saveSystemConfig,
  buildBackupCron
}
