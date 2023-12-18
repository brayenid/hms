const { Pool } = require('pg')
const generateId = require('../globals/idgenerator')

class BookingService {
  constructor() {
    this._pool = new Pool()
  }

  async addBooking(payload) {
    const { startDate, endDate, guest, room, deposit, admin } = payload
    const id = generateId(40, '1234567890qwertyuiopasdfghjklzxcvbnm')
    try {
      const query = {
        text: `
            INSERT INTO bookings (id, guest, room, start_date, end_date, deposit, created_by) 
            VALUES($1, $2, $3, $4, $5, $6, $7)
            `,
        values: [id, guest, room, startDate, endDate, deposit, admin]
      }

      await this._pool.query(query)
    } catch (error) {
      throw new Error(`Add booking : ${error.message}`)
    }
  }
}

module.exports = BookingService
