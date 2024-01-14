const autoBind = require('auto-bind')
const TransactionService = require('../../services/TransactionService')
const csvWriter = require('csv-writer').createObjectCsvWriter

class TransactionController {
  constructor() {
    this.service = new TransactionService()

    autoBind(this)
  }

  async getTransactions(req, res) {
    const { limit, search, start, end } = req.query

    try {
      const response = await this.service.getTransactions(limit, search, start, end)

      return res.status(200).json({
        status: 'success',
        data: response
      })
    } catch (error) {
      return res.status(400).json({
        status: 'fail',
        message: error.message
      })
    }
  }

  async getTransactionById(req, res) {
    const { transactionId } = req.params

    try {
      const response = await this.service.getTransactionById(transactionId)

      return res.status(200).json({
        status: 'success',
        data: response
      })
    } catch (error) {
      return res.status(400).json({
        status: 'fail',
        message: error.message
      })
    }
  }

  async getTransactionsFreq(req, res) {
    const { limit } = req.query
    try {
      const response = await this.service.getTransactionsFreq(limit)

      return res.status(200).json({
        status: 'success',
        data: response
      })
    } catch (error) {
      return res.status(400).json({
        status: 'fail',
        message: error.message
      })
    }
  }

  async transactionToCsv(req, res) {
    const { start, end, limit, search } = req.query
    try {
      const response = await this.service.transactionsReport(limit, search, start, end)
      // Data JSON yang akan dikonversi menjadi CSV
      const jsonData = [
        { name: 'John Doe', age: 30, city: 'New York' },
        { name: 'Jane Doe', age: 25, city: 'Los Angeles' },
        { name: 'Bob Smith', age: 35, city: 'Chicago' }
      ]

      // Membuat penulisan CSV di memori
      const csvData = []
      csvData.push(Object.keys(jsonData[0])) // Menambahkan header

      for (const row of jsonData) {
        csvData.push(Object.values(row))
      }

      // Mengirim file CSV sebagai respons
      res.setHeader('Content-Type', 'text/csv')
      res.setHeader('Content-Disposition', 'attachment; filename=output.csv')
      res.csv(csvData)
    } catch (error) {
      return res.status(400).json({
        status: 'fail',
        message: error.message
      })
    }
  }
}

module.exports = TransactionController
