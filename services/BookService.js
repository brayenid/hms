const { Pool } = require('pg')
const generateId = require('../globals/idgenerator')

class BookingService {
  constructor() {
    this._pool = new Pool()
  }

  async addBooking(payload) {
    const {
      startDate,
      endDate,
      guest,
      room,
      checkedIn,
      paid,
      deposit,
      bookedBy,
      admin,
      totalRoom,
      totalExtra,
      extraPerson,
      extraBed,
      extraBreakfast,
      extraDecor
    } = payload
    const id = generateId(40, '1234567890qwertyuiopasdfghjklzxcvbnmopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ')
    try {
      const query = {
        text: `
        INSERT INTO 
        bookings (id, guest, room, start_date, end_date, deposit, checked_in, paid, booked_by, total_room, total_extra, extra_person, extra_bed, extra_breakfast, extra_decor, created_by, updated_by) 
        VALUES($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $16)
        `,
        values: [
          id,
          guest,
          room,
          startDate,
          endDate,
          deposit,
          checkedIn,
          paid,
          bookedBy,
          totalRoom,
          totalExtra,
          extraPerson,
          extraBed,
          extraBreakfast,
          extraDecor,
          admin
        ]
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
        SELECT rooms.id, rooms.number, rooms.smoking, rooms.bed, rooms_cat.category, rooms.category AS "categoryId", rooms_cat.price, rooms.cleaned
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

  async getBookInfoByCheckIn(limit = 20, startDate, endDate, search = '') {
    try {
      const query = {
        text: `
        SELECT 
        bookings.id,
        bookings.guest,
        bookings.room,
        bookings.booked_by AS "bookedBy",
        bookings.start_date AS "startDate",
        bookings.end_date AS "endDate",
        bookings.deposit,
        bookings.paid,
        bookings.extra_person AS "extraPerson",
        bookings.extra_bed AS "extraBed",
        bookings.extra_decor AS "extraDecor",
        bookings.extra_breakfast AS "extraBreakfast",
        bookings.total_room AS "totalRoom",
        bookings.total_extra AS "totalExtra",
        bookings.created_by AS "receivedBy",
        bookings.created_at AS "createdAt"
        FROM bookings
        WHERE checked_in = false AND booked_by ILIKE $2
        `,
        values: [limit, `%${search}%`]
      }
      if (startDate || endDate) {
        query.text += `
         AND start_date >= $3 AND end_date <= $4
        `
        query.values.push(startDate, endDate)
      }

      query.text += ' ORDER BY created_at DESC LIMIT $1'

      const { rows } = await this._pool.query(query)

      return rows
    } catch (error) {
      throw new Error(`Get book info by check-in : ${error.message}`)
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
        text: `
        SELECT 
        bookings.id,
        bookings.guest,
        bookings.room,
        bookings.booked_by AS "bookedBy",
        bookings.start_date AS "startDate",
        bookings.end_date AS "endDate",
        bookings.deposit,
        bookings.paid,
        bookings.extra_person AS "extraPerson",
        bookings.extra_bed AS "extraBed",
        bookings.extra_decor AS "extraDecor",
        bookings.extra_breakfast AS "extraBreakfast",
        bookings.total_room AS "totalRoom",
        bookings.total_extra AS "totalExtra",
        bookings.created_by AS "receivedBy",
        bookings.created_at AS "createdAt"
        FROM bookings WHERE id = $1 LIMIT 1
        `,
        values: [id]
      }

      const { rowCount, rows } = await this._pool.query(query)

      if (!rowCount) throw new Error('Data booking tidak ditemukan')

      return rows[0]
    } catch (error) {
      throw new Error(`Get book info by id : ${error.message}`)
    }
  }
}

module.exports = BookingService
