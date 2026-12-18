const cron = require('node-cron')
const { getSystemConfig, buildBackupCron } = require('./system-config')
const { backupDb, BACKUP_DIR } = require('./backuppg')
const { clearOldLogs } = require('./logs-control')

let backupTask = null
let logTask = null

const stopTasks = () => {
  if (backupTask) {
    backupTask.stop()
    backupTask = null
  }
  if (logTask) {
    logTask.stop()
    logTask = null
  }
}

const initScheduler = () => {
  stopTasks()
  const cfg = getSystemConfig()

  if (cfg.backupEnabled) {
    const expr = buildBackupCron(cfg)
    if (cron.validate(expr)) {
      backupTask = cron.schedule(expr, () => {
        const latest = getSystemConfig()
        backupDb(BACKUP_DIR, latest.backupRetentionDays, 'system').catch((err) => {
          console.error('Scheduled backup failed:', err.message)
        })
      })
    }
  }

  if (cfg.logRetentionEnabled) {
    const [hourStr, minStr] = (cfg.backupTime || '15:00').split(':')
    const expr = `${parseInt(minStr, 10) || 0} ${parseInt(hourStr, 10) || 15} * * *`
    logTask = cron.schedule(expr, () => {
      const latest = getSystemConfig()
      clearOldLogs(latest.logRetentionDays)
    })
  }
}

module.exports = {
  initScheduler,
  reloadScheduler: initScheduler
}
