const { Pool } = require('pg')
const { getSystemConfig } = require('./system-config')

const pool = new Pool()

const clearOldLogs = async (daysOverride) => {
  try {
    const cfg = getSystemConfig()
    if (!cfg.logRetentionEnabled && !daysOverride) return 0
    const days = Math.max(parseInt(daysOverride || cfg.logRetentionDays, 10) || 7, 1)

    const { rowCount } = await pool.query({
      text: "DELETE FROM logs WHERE created_at < NOW() - ($1 || ' days')::interval",
      values: [days]
    })
    return rowCount
  } catch (error) {
    console.error('Clear old logs error:', error)
    return 0
  }
}

module.exports = { clearOldLogs }
