const autoBind = require('auto-bind')
const LogService = require('../../services/LogService')

class LogsController {
  constructor() {
    this.service = new LogService()

    autoBind(this)
  }

  async getLogs(req, res) {
    try {
      const { search = '', admin = '', start, end, limit = 30, offset = 0 } = req.query
      const result = await this.service.getLogsPaginated(search, admin, start, end, limit, offset)
      return res.status(200).json({
        status: 'success',
        data: result
      })
    } catch (error) {
      return res.status(400).json({
        status: 'fail',
        message: error.message
      })
    }
  }

  async removeLogs(req, res) {
    try {
      const { days } = req.query
      let deletedCount = 0
      let message = 'Semua log berhasil dibersihkan'

      if (days && days !== 'all') {
        const parsedDays = parseInt(days, 10)
        if (isNaN(parsedDays) || parsedDays <= 0) {
          throw new Error('Rentang hari tidak valid')
        }
        deletedCount = await this.service.removeLogsOlderThan(parsedDays)
        message = `${deletedCount} log yang lebih dari ${parsedDays} hari berhasil dihapus`
      } else {
        deletedCount = await this.service.removeAllLogs()
        message = `${deletedCount} log berhasil dibersihkan`
      }

      return res.status(200).json({
        status: 'success',
        message,
        deletedCount
      })
    } catch (error) {
      return res.status(400).json({
        status: 'fail',
        message: error.message
      })
    }
  }
}

module.exports = LogsController
