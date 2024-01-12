const { Pool } = require('pg')
const { invoiceNumberGenerator } = require('../globals/invoicegenerator')

class TransactionService {
  constructor() {
    this._pool = new Pool()
  }

  async addTransaction(payload) {
    const { bookingId, admin } = payload
    const latestInvoice = await this._getLatestInvoice()
    const invoiceNumber = invoiceNumberGenerator(latestInvoice)

    try {
      const query = {
        text: `
        INSERT INTO settled_transactions (id, booking, created_by, updated_by)
        VALUES ($1, $2, $3, $3)
        `,
        values: [invoiceNumber, bookingId, admin]
      }

      await this._pool.query(query)
      return invoiceNumber
    } catch (error) {
      throw new Error(`Add transaction : ${error.message}`)
    }
  }

  // async get

  async _getLatestInvoice() {
    try {
      const { rows, rowCount } = await this._pool.query(
        'SELECT id FROM settled_transactions ORDER BY created_at DESC LIMIT 1'
      )
      if (!rowCount) {
        return 'INV-ORB-0000000'
      }
      return rows[0].id
    } catch (error) {
      throw new Error(`Get latest invoice : ${error.message}`)
    }
  }
}

module.exports = TransactionService
