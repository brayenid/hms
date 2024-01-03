const { Pool } = require('pg')
const generateId = require('../globals/idgenerator')

class BookingService {
  constructor() {
    this._pool = new Pool()
  }

  async addBooking(payload) {
    const { startDate, endDate, guest, room, checkedIn, paid, deposit, bookedBy, admin } = payload
    const id = generateId(40, '1234567890qwertyuiopasdfghjklzxcvbnm')
    try {
      const query = {
        text: `
        INSERT INTO 
        bookings (id, guest, room, start_date, end_date, deposit, checked_in, paid, booked_by, created_by, updated_by) 
        VALUES($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $10)
        `,
        values: [id, guest, room, startDate, endDate, deposit, checkedIn, paid, bookedBy, admin]
      }

      await this._pool.query(query)
    } catch (error) {
      throw new Error(`Add booking : ${error.message}`)
    }
  }

  async getBookInfo(payload) {
    const { startDate, endDate, room } = payload
    try {
      const query = {
        text: `
        SELECT id, start_date AS "startDate", end_date AS "endDate" FROM bookings
        WHERE (
          ($1 >= start_date AND $1 <= end_date) OR
          ($2 >= start_date AND $2 <= end_date) OR
          (start_date >= $1 AND end_date <= $2)
          ) AND room = $3
        LIMIT 1
        `,
        values: [startDate, endDate, room]
      }

      const { rowCount } = await this._pool.query(query)
      if (rowCount) {
        throw new Error('Kamar ini tidak tersedia pada tanggal tersebut')
      }
    } catch (error) {
      throw new Error(`Get book info : ${error.message}`)
    }
  }

  async getBookInfoByRoom(room) {
    try {
      const query = {
        text: `
        SELECT id, start_date AS "startDate", end_date AS "endDate"
        FROM bookings
        WHERE room = $1
        `,
        values: [room]
      }

      const { rows } = await this._pool.query(query)

      return rows
    } catch (error) {
      throw new Error(`Get book info by room : ${error.message}`)
    }
  }

  async getBookInfoByDate(start, end) {
    try {
      const query = {
        text: `
        SELECT rooms.id, rooms.number, rooms.smoking, rooms.bed, rooms_cat.category, rooms_cat.price
        FROM rooms
        JOIN rooms_cat
        ON rooms.category = rooms_cat.id
        WHERE rooms.id NOT IN (
          SELECT room
          FROM bookings
          WHERE (
              ($1 >= start_date AND $1 <= end_date) OR
              ($2 >= start_date AND $2 <= end_date) OR
              (start_date >= $1 AND end_date <= $2)
          )
        )
        `,
        values: [start, end]
      }
      const { rows } = await this._pool.query(query)

      return rows
    } catch (error) {
      throw new Error(`Get book info by date : ${error.message}`)
    }
  }

  async patchBooking(payload) {
    const { id, deposit, admin } = payload

    try {
      const query = {
        text: `
        UPDATE bookings SET deposit = $1, updated_by = $2
        WHERE id = $3
        `,
        values: [deposit, admin, id]
      }

      await this._pool.query(query)
    } catch (error) {
      throw new Error(`Put booking : ${error.message}`)
    }
  }

  async removeBooking(id) {
    try {
      const query = {
        text: 'DELETE FROM bookings WHERE id = $1',
        values: [id]
      }

      await this._pool.query(query)
    } catch (error) {
      throw new Error(`Remove booking : ${error.message}`)
    }
  }

  async getBookInfoById(id) {
    try {
      const query = {
        text: 'SELECT id FROM bookings WHERE id = $1 LIMIT 1',
        values: [id]
      }

      const { rowCount, rows } = await this._pool.query(query)

      if (!rowCount) throw new Error('Data booking tidak ditemukan')

      return rows
    } catch (error) {
      throw new Error(`Get book info by id : ${error.message}`)
    }
  }
}

module.exports = BookingService
