const generateId = require('../globals/idgenerator')
const { pool } = require('../db/pool')

class BookingService {
  constructor() {
    this._pool = pool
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
      extraDecor,
      discount,
      source
    } = payload
    const id = generateId(40, 'qwertyuiopasdfghjklzxcvbnmQWERTYUIOPASDFGJHKLZXCVBNM1234567890')
    try {
      const query = {
        text: `
        INSERT INTO 
          bookings (id, guest, room, start_date, end_date, deposit, checked_in, paid, booked_by, total_room, total_extra, extra_person, extra_bed, extra_breakfast, extra_decor, created_by, updated_by, discount, source) 
        VALUES
          ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $16, $17, $18)
        RETURNING
          id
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
          admin,
          discount,
          source
        ]
      }

      const { rows } = await this._pool.query(query)
      return rows[0].id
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
          ($1 >= start_date AND $1 < end_date) OR
          ($2 > start_date AND $2 <= end_date) OR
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

  async getActiveBookByRoom(room) {
    try {
      const query = {
        text: `
        SELECT id
        FROM bookings
        WHERE room = $1 AND checked_in = true AND checked_out = false
        `,
        values: [room]
      }
      const { rowCount } = await this._pool.query(query)

      if (rowCount) {
        throw new Error('Kamar ini sedang digunakan')
      }
    } catch (error) {
      throw new Error(`Get active book by room : ${error.message}`)
    }
  }

  async getBookInfoByDate(start, end, search = '') {
    try {
      const query = {
        text: `
        SELECT 
          rooms.id, 
          rooms.number, 
          rooms.smoking, 
          rooms.bed, 
          rooms_cat.category, 
          rooms.category AS "categoryId", 
          rooms_cat.price, 
          rooms.cleaned,
          rooms.available
        FROM 
          rooms
        JOIN 
          rooms_cat
        ON 
          rooms.category = rooms_cat.id
        WHERE rooms.id NOT IN (
          SELECT room
          FROM bookings
          WHERE (
            ($1 >= start_date AND $1 < end_date) OR
            ($2 > start_date AND $2 <= end_date) OR
            (start_date >= $1 AND end_date <= $2)
          )
        ) 
          AND (rooms.number::text ILIKE $3 OR rooms_cat.category ILIKE $3)
          ORDER BY rooms.number
        `,
        values: [start, end, `%${search}%`]
      }
      const { rows } = await this._pool.query(query)

      return rows
    } catch (error) {
      throw new Error(`Get book info by date : ${error.message}`)
    }
  }

  async getBookInfoByDateAvailability(start, end) {
    try {
      const query = {
        text: `
        SELECT 
          rooms.id, 
          rooms.number, 
          rooms.smoking, 
          rooms.bed, 
          rooms_cat.category, 
          rooms.category AS "categoryId", 
          rooms_cat.price, 
          rooms.cleaned,
          rooms.available
        FROM 
          rooms
        JOIN 
          rooms_cat
        ON 
          rooms.category = rooms_cat.id
          WHERE rooms.id NOT IN (
            SELECT room
            FROM bookings
            WHERE (
              ($1 >= start_date AND $1 < end_date) OR
              ($2 > start_date AND $2 <= end_date) OR
              (start_date >= $1 AND end_date <= $2)
            )
          )
        ORDER BY
          rooms.number
        ASC
        `,
        values: [start, end]
      }
      const { rows } = await this._pool.query(query)
      return rows
    } catch (error) {
      throw new Error(`Get book info by date : ${error.message}`)
    }
  }

  async getBookInfoByDateForExtends(start, end, bookingId) {
    try {
      const query = {
        text: `
        SELECT 
          rooms.id, 
          rooms.number, 
          rooms.smoking, 
          rooms.bed, 
          rooms_cat.category, 
          rooms.category AS "categoryId", 
          rooms_cat.price, 
          rooms.cleaned,
          rooms.available
        FROM 
          rooms
        JOIN 
          rooms_cat
        ON 
          rooms.category = rooms_cat.id
          WHERE rooms.id NOT IN (
            SELECT room
            FROM bookings
            WHERE (
              ($1 >= start_date AND $1 < end_date) OR
              ($2 > start_date AND $2 <= end_date) OR
              (start_date >= $1 AND end_date <= $2)
            ) AND
            id != $3
          )
        ORDER BY
          rooms.number
        ASC
        `,
        values: [start, end, bookingId]
      }
      const { rows } = await this._pool.query(query)

      return rows
    } catch (error) {
      throw new Error(`Get book info by date : ${error.message}`)
    }
  }

  async getBookInfoByCheckInPaginated(limit = 20, offset = 0, startDate, endDate, search = '') {
    try {
      const parsedLimit = Math.max(1, parseInt(limit, 10) || 20)
      const parsedOffset = Math.max(0, parseInt(offset, 10) || 0)
      const values = [`%${search || ''}%`]
      let whereClause = 'WHERE checked_in = false AND (bookings.id ILIKE $1 OR bookings.booked_by ILIKE $1 OR rooms.number::text ILIKE $1)'

      if (startDate || endDate) {
        values.push(startDate || '1900-01-01', endDate || '2999-12-31')
        whereClause += ` AND (bookings.start_date >= $${values.length - 1} AND bookings.end_date <= $${values.length})`
      }

      const countQuery = {
        text: `
        SELECT COUNT(*)::int AS total
        FROM bookings
        JOIN rooms ON bookings.room = rooms.id
        ${whereClause}
        `,
        values: [...values]
      }

      const dataValues = [...values, parsedLimit, parsedOffset]
      const dataQuery = {
        text: `
        SELECT
          bookings.id,
          bookings.guest,
          bookings.room,
          rooms.number,
          bookings.booked_by AS "bookedBy",
          bookings.start_date AS "startDate",
          bookings.end_date AS "endDate",
          bookings.deposit,
          bookings.paid,
          bookings.discount,
          bookings.total_room AS "totalRoom",
          bookings.total_extra AS "totalExtra",
          bookings.source
        FROM bookings
        JOIN rooms ON bookings.room = rooms.id
        ${whereClause}
        ORDER BY bookings.start_date ASC
        LIMIT $${dataValues.length - 1} OFFSET $${dataValues.length}
        `,
        values: dataValues
      }

      const [countRes, dataRes] = await Promise.all([
        this._pool.query(countQuery),
        this._pool.query(dataQuery)
      ])

      const total = countRes.rows[0]?.total || 0
      const hasMore = parsedOffset + dataRes.rows.length < total

      return {
        total,
        hasMore,
        bookings: dataRes.rows
      }
    } catch (error) {
      throw new Error(`Get book info by check-in paginated : ${error.message}`)
    }
  }

  async getBookInfoByCheckIn(limit = 50, startDate, endDate, search = '') {
    try {
      const query = {
        text: `
        SELECT 
          bookings.id,
          bookings.guest,
          bookings.room,
          rooms.number,
          bookings.booked_by AS "bookedBy",
          bookings.start_date AS "startDate",
          bookings.end_date AS "endDate",
          bookings.deposit,
          bookings.paid,
          bookings.discount,
          bookings.extra_person AS "extraPerson",
          bookings.extra_bed AS "extraBed",
          bookings.extra_decor AS "extraDecor",
          bookings.extra_breakfast AS "extraBreakfast",
          bookings.total_room AS "totalRoom",
          bookings.total_extra AS "totalExtra",
          bookings.created_by AS "receivedBy",
          bookings.created_at AS "createdAt"
        FROM 
          bookings
        JOIN
          rooms
        ON
          bookings.room = rooms.id
        WHERE 
          checked_in = false AND (bookings.id ILIKE $2 OR bookings.booked_by ILIKE $2)
        `,
        values: [limit, `%${search}%`]
      }
      if (startDate || endDate) {
        query.text += `
         AND start_date >= $3 AND end_date <= $4
        `
        query.values.push(startDate, endDate)
      }

      query.text += ' ORDER BY start_date ASC LIMIT $1'

      const { rows } = await this._pool.query(query)

      return rows
    } catch (error) {
      throw new Error(`Get book info by check-in : ${error.message}`)
    }
  }

  async getBookInfoByCheckOutPaginated(limit = 20, offset = 0, startDate, endDate, search = '') {
    try {
      const parsedLimit = Math.max(1, parseInt(limit, 10) || 20)
      const parsedOffset = Math.max(0, parseInt(offset, 10) || 0)
      const values = [`%${search || ''}%`]
      let whereClause =
        'WHERE checked_out = false AND checked_in = true AND (bookings.id ILIKE $1 OR bookings.booked_by ILIKE $1 OR COALESCE(guests.name, \'\') ILIKE $1 OR rooms.number::text ILIKE $1)'

      if (startDate || endDate) {
        values.push(startDate || '1900-01-01', endDate || '2999-12-31')
        whereClause += ` AND (bookings.start_date >= $${values.length - 1} AND bookings.end_date <= $${values.length})`
      }

      const countQuery = {
        text: `
        SELECT COUNT(*)::int AS total
        FROM bookings
        JOIN rooms ON bookings.room = rooms.id
        LEFT JOIN guests ON bookings.guest = guests.id
        ${whereClause}
        `,
        values: [...values]
      }

      const dataValues = [...values, parsedLimit, parsedOffset]
      const dataQuery = {
        text: `
        SELECT
          bookings.id,
          bookings.guest,
          guests.name,
          bookings.room,
          rooms.number,
          bookings.booked_by AS "bookedBy",
          bookings.start_date AS "startDate",
          bookings.end_date AS "endDate",
          bookings.deposit,
          bookings.paid,
          bookings.source
        FROM bookings
        JOIN rooms ON bookings.room = rooms.id
        LEFT JOIN guests ON bookings.guest = guests.id
        ${whereClause}
        ORDER BY bookings.end_date ASC
        LIMIT $${dataValues.length - 1} OFFSET $${dataValues.length}
        `,
        values: dataValues
      }

      const [countRes, dataRes] = await Promise.all([
        this._pool.query(countQuery),
        this._pool.query(dataQuery)
      ])

      const total = countRes.rows[0]?.total || 0
      const hasMore = parsedOffset + dataRes.rows.length < total

      return {
        total,
        hasMore,
        bookings: dataRes.rows
      }
    } catch (error) {
      throw new Error(`Get book info by check-out paginated : ${error.message}`)
    }
  }

  async getBookInfoByCheckOut(limit = 50, startDate, endDate, search = '') {
    try {
      const query = {
        text: `
        SELECT 
          bookings.id,
          bookings.guest,
          guests.name,
          bookings.room,
          rooms.number,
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
        FROM 
          bookings
        JOIN
          rooms
        ON
          bookings.room = rooms.id
        JOIN
          guests
        ON bookings.guest = guests.id
        WHERE 
          checked_out = false AND checked_in = true AND (bookings.id ILIKE $2 OR bookings.booked_by ILIKE $2 OR guests.name ILIKE $2)
        `,
        values: [limit, `%${search}%`]
      }
      if (startDate || endDate) {
        query.text += `
         AND start_date >= $3 AND end_date <= $4
        `
        query.values.push(startDate, endDate)
      }

      query.text += ' ORDER BY end_date ASC LIMIT $1'

      const { rows } = await this._pool.query(query)

      return rows
    } catch (error) {
      throw new Error(`Get book info by check-out : ${error.message}`)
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

  async patchBookingSchedule(payload) {
    const { id, startDate, endDate, room, admin } = payload
    const currentTime = new Date()

    try {
      const existingRes = await this._pool.query({
        text: 'SELECT id, checked_in AS "checkedIn", checked_out AS "checkedOut" FROM bookings WHERE id = $1 LIMIT 1',
        values: [id]
      })

      if (!existingRes.rowCount) {
        throw new Error('Data booking tidak ditemukan')
      }
      if (existingRes.rows[0].checkedOut) {
        throw new Error('Booking yang sudah check-out tidak dapat diubah jadwalnya')
      }

      const start = new Date(startDate)
      const end = new Date(endDate)
      const nights = Math.ceil((end - start) / (1000 * 60 * 60 * 24))
      if (!startDate || !endDate || Number.isNaN(nights) || nights <= 0) {
        throw new Error('Tanggal check-out harus lebih besar dari tanggal check-in')
      }

      // Check room conflict excluding this booking itself
      const conflictRes = await this._pool.query({
        text: `
        SELECT id
        FROM bookings
        WHERE room = $1
          AND id != $2
          AND checked_out = false
          AND start_date < $4
          AND end_date > $3
        LIMIT 1
        `,
        values: [room, id, startDate, endDate]
      })

      if (conflictRes.rowCount > 0) {
        throw new Error('Kamar sudah terpesan pada rentang tanggal yang dipilih')
      }

      const roomRes = await this._pool.query({
        text: `
        SELECT rooms.id, rooms.number, rooms_cat.price
        FROM rooms
        JOIN rooms_cat ON rooms.category = rooms_cat.id
        WHERE rooms.id = $1
        LIMIT 1
        `,
        values: [room]
      })

      if (!roomRes.rowCount) {
        throw new Error('Kamar tujuan tidak ditemukan')
      }

      const totalRoom = Number(roomRes.rows[0].price) * nights

      await this._pool.query({
        text: `
        UPDATE bookings
        SET
          room = $1,
          start_date = $2,
          end_date = $3,
          total_room = $4,
          updated_by = $5,
          updated_at = $6
        WHERE id = $7
        `,
        values: [room, startDate, endDate, totalRoom, admin, currentTime, id]
      })

      return {
        roomNumber: roomRes.rows[0].number,
        nights,
        totalRoom
      }
    } catch (error) {
      throw new Error(`Ubah jadwal booking : ${error.message}`)
    }
  }

  async removeBooking(id) {
    try {
      const query = {
        text: `
        DELETE FROM 
          bookings 
        WHERE 
          id = $1
        RETURNING
          booked_by AS "bookedBy",
          room,
          start_date AS "startDate",
          end_date AS "endDate",
          paid,
          deposit
        `,
        values: [id]
      }

      const { rows } = await this._pool.query(query)
      return rows[0]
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
          COALESCE(guests.name, 'No Guest') AS "guestName",
          bookings.room,
          bookings.booked_by AS "bookedBy",
          bookings.start_date AS "startDate",
          bookings.end_date AS "endDate",
          bookings.deposit,
          bookings.paid,
          bookings.discount,
          bookings.checked_in AS "checkedIn",
          bookings.checked_out AS "checkedOut",
          bookings.source,
          bookings.extra_person AS "extraPerson",
          bookings.extra_bed AS "extraBed",
          bookings.extra_decor AS "extraDecor",
          bookings.extra_breakfast AS "extraBreakfast",
          bookings.total_room AS "totalRoom",
          bookings.total_extra AS "totalExtra",
          accounts.name AS "receivedBy",
          bookings.created_at AS "createdAt"
        FROM 
          bookings
        LEFT JOIN
          guests
        ON
          bookings.guest = guests.id
        JOIN
          accounts
        ON
          bookings.updated_by = accounts.id
        WHERE 
          bookings.id = $1 LIMIT 1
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

  async getActiveBookings(search = '', limit = 15) {
    try {
      const query = {
        text: `
        SELECT
          bookings.id,
          rooms.number,
          guests.name,
          bookings.booked_by AS "bookedBy",
          bookings.start_date AS "startDate",
          bookings.end_date AS "endDate"
        FROM bookings
        JOIN rooms ON bookings.room = rooms.id
        LEFT JOIN guests ON bookings.guest = guests.id
        WHERE bookings.checked_in = true
          AND bookings.checked_out = false
          AND (
            CAST(rooms.number AS TEXT) ILIKE $1
            OR COALESCE(guests.name, '') ILIKE $1
            OR bookings.booked_by ILIKE $1
          )
        ORDER BY rooms.number ASC
        LIMIT $2
        `,
        values: [`%${search}%`, limit]
      }

      const { rows } = await this._pool.query(query)

      return rows
    } catch (error) {
      throw new Error(`Get active booking : ${error.message}`)
    }
  }

  async checkInBooking(payload) {
    const { bed, breakfast, person, decor, deposit, guest, totalExtra, admin, paid, id } = payload
    const currentTime = new Date()

    try {
      const query = {
        text: `
        UPDATE bookings 
        SET 
        extra_bed = $1, 
        extra_breakfast = $2, 
        extra_person = $3, 
        extra_decor = $4, 
        deposit = $5, 
        guest = $6, 
        total_extra = $7,
        paid = $8,
        checked_in = true,
        updated_at = $9,
        updated_by = $10
        WHERE id = $11
        `,
        values: [bed, breakfast, person, decor, deposit, guest, totalExtra, paid, currentTime, admin, id]
      }

      await this._pool.query(query)
    } catch (error) {
      throw new Error(`Check in booking : ${error.message}`)
    }
  }

  async checkOutBooking(payload) {
    const { fines, admin, paid, id } = payload
    const currentTime = new Date()

    try {
      const query = {
        text: `
        UPDATE bookings 
        SET 
        total_fines = $1,
        paid = $2,
        checked_out = true,
        updated_at = $3,
        updated_by = $4
        WHERE id = $5
        RETURNING room, total_room AS "totalRoom", total_extra AS "totalExtra"
        `,
        values: [fines, paid, currentTime, admin, id]
      }

      const { rows } = await this._pool.query(query)
      return rows[0]
    } catch (error) {
      throw new Error(`Check out booking : ${error.message}`)
    }
  }

  async undoCheckIn(payload) {
    const currentTime = new Date()
    const { admin, id, paid = 0 } = payload

    try {
      const query = {
        text: `
        UPDATE
          bookings
        SET
          checked_in = false,
          updated_at = $1,
          updated_by = $2,
          paid = $3
        WHERE
          id = $4
        `,
        values: [currentTime, admin, paid, id]
      }

      await this._pool.query(query)
    } catch (error) {
      throw new Error(`Undo Check in booking : ${error.message}`)
    }
  }

  async undoCheckOut(payload) {
    const currentTime = new Date()
    const { admin, id, paid = 0 } = payload

    try {
      const conflictRes = await this._pool.query({
        text: `
        SELECT id
        FROM bookings
        WHERE room = (SELECT room FROM bookings WHERE id = $1)
          AND checked_in = true
          AND checked_out = false
          AND id != $1
        LIMIT 1
        `,
        values: [id]
      })

      if (conflictRes.rowCount > 0) {
        throw new Error('Kamar sedang ditempati tamu lain, tidak dapat membatalkan check-out')
      }

      const query = {
        text: `
        UPDATE
          bookings
        SET
          checked_out = false,
          updated_at = $1,
          updated_by = $2,
          paid = $3
        WHERE
          id = $4
        `,
        values: [currentTime, admin, paid, id]
      }

      await this._pool.query(query)
    } catch (error) {
      throw new Error(`Undo Check Out booking : ${error.message}`)
    }
  }

  async patchCheckOutRoom(payload) {
    const { room, totalRoom, totalExtra, extraPerson, extraBed, extraBreakfast, extraDecor, admin, id } = payload

    const currentTime = new Date()
    try {
      const query = {
        text: `
        UPDATE bookings 
        SET 
          room = $1, 
          total_room = $2, 
          total_extra = $3, 
          extra_person = $4, 
          extra_bed = $5, 
          extra_breakfast = $6, 
          extra_decor = $7,
          updated_by = $8,
          updated_at = $9
        WHERE id = $10
        `,
        values: [room, totalRoom, totalExtra, extraPerson, extraBed, extraBreakfast, extraDecor, admin, currentTime, id]
      }

      await this._pool.query(query)
    } catch (error) {
      throw new Error(`Put check out room : ${error.message}`)
    }
  }

  async bookingStatistic(startDate, endDate) {
    try {
      const formatDate = (date) => {
        const y = date.getFullYear()
        const m = String(date.getMonth() + 1).padStart(2, '0')
        const d = String(date.getDate()).padStart(2, '0')
        return `${y}-${m}-${d}`
      }

      const today = new Date()
      const defaultStart = new Date(today)
      defaultStart.setDate(today.getDate() - 2)
      const defaultEnd = new Date(today)
      defaultEnd.setDate(today.getDate() + 12)

      const rangeStart = startDate || formatDate(defaultStart)
      const rangeEnd = endDate || formatDate(defaultEnd)

      const roomsQuery = {
        text: `
        SELECT
          rooms.id,
          rooms.number,
          rooms_cat.category,
          rooms.cleaned,
          rooms.available
        FROM
          rooms
        JOIN
          rooms_cat
        ON
          rooms.category = rooms_cat.id
        ORDER BY
          rooms.number ASC
        `
      }

      const bookingsQuery = {
        text: `
        SELECT
          bookings.id,
          bookings.room AS "roomId",
          rooms.number,
          bookings.booked_by AS "bookedBy",
          guests.name AS "guestName",
          bookings.source,
          bookings.start_date AS "startDate",
          bookings.end_date AS "endDate",
          bookings.checked_in AS "checkIn",
          bookings.checked_out AS "checkOut",
          t.id AS "invoiceId"
        FROM
          bookings
        JOIN
          rooms
        ON
          bookings.room = rooms.id
        LEFT JOIN
          guests
        ON
          bookings.guest = guests.id
        LEFT JOIN
          settled_transactions t
        ON
          t.booking = bookings.id
        WHERE
          bookings.start_date <= $2
          AND bookings.end_date >= $1
        ORDER BY
          bookings.start_date ASC
        `,
        values: [rangeStart, rangeEnd]
      }

      const [roomsRes, bookingsRes] = await Promise.all([
        this._pool.query(roomsQuery),
        this._pool.query(bookingsQuery)
      ])

      return {
        range: { start: rangeStart, end: rangeEnd },
        rooms: roomsRes.rows,
        bookings: bookingsRes.rows
      }
    } catch (error) {
      throw new Error(`Booking statistic : ${error.message}`)
    }
  }

  async validateBookingBeforeRemove(id) {
    try {
      const query = {
        text: `
        SELECT id, checked_in AS "checkedIn"
        FROM bookings WHERE id = $1 LIMIT 1
        `,
        values: [id]
      }

      const { rowCount, rows } = await this._pool.query(query)

      if (!rowCount) throw new Error('Data booking tidak ditemukan')
      if (rows[0].checkedIn) throw new Error('Booking yang telah check-in tidak dapat dihapus')

      return rows[0]
    } catch (error) {
      throw new Error(`Get book info by id : ${error.message}`)
    }
  }

  async getGuestSleepIn() {
    try {
      const { rowCount } = await this._pool.query(
        'SELECT id FROM bookings WHERE checked_in = true AND checked_out = false'
      )
      return rowCount
    } catch (error) {
      throw new Error(`Get guest sleep in : ${error.message}`)
    }
  }

  async getSidebarCounts() {
    try {
      const { rows } = await this._pool.query(`
        SELECT
          COUNT(*) FILTER (WHERE checked_in = false AND checked_out = false)::int AS "checkInCount",
          COUNT(*) FILTER (WHERE checked_in = true AND checked_out = false)::int AS "checkOutCount"
        FROM bookings
      `)
      return {
        checkInCount: rows[0]?.checkInCount || 0,
        checkOutCount: rows[0]?.checkOutCount || 0
      }
    } catch (error) {
      throw new Error(`Get sidebar counts : ${error.message}`)
    }
  }

  async globalSearch(rawQuery = '') {
    const q = String(rawQuery || '').trim()
    if (q.length < 2) {
      return { checkIn: [], checkOut: [], invoices: [] }
    }

    const pattern = `%${q}%`
    try {
      const [bookingsRes, invoicesRes] = await Promise.all([
        this._pool.query({
          text: `
            SELECT
              b.id,
              b.booked_by AS "bookedBy",
              g.name AS "guestName",
              r.number AS "roomNumber",
              b.start_date AS "startDate",
              b.end_date AS "endDate",
              b.checked_in AS "checkedIn"
            FROM bookings b
            JOIN rooms r ON b.room = r.id
            LEFT JOIN guests g ON b.guest = g.id
            WHERE b.checked_out = false
              AND (
                b.id ILIKE $1
                OR b.booked_by ILIKE $1
                OR COALESCE(g.name, '') ILIKE $1
                OR r.number::text ILIKE $1
              )
            ORDER BY b.created_at DESC
            LIMIT 10
          `,
          values: [pattern]
        }),
        this._pool.query({
          text: `
            SELECT
              t.id,
              b.booked_by AS "bookedBy",
              g.name AS "guestName",
              r.number AS "roomNumber",
              b.start_date AS "startDate",
              b.end_date AS "endDate",
              t.created_at AS "settledDate"
            FROM settled_transactions t
            JOIN bookings b ON t.booking = b.id
            JOIN rooms r ON b.room = r.id
            LEFT JOIN guests g ON b.guest = g.id
            WHERE (
              t.id ILIKE $1
              OR b.id ILIKE $1
              OR b.booked_by ILIKE $1
              OR COALESCE(g.name, '') ILIKE $1
              OR r.number::text ILIKE $1
            )
            ORDER BY t.created_at DESC
            LIMIT 6
          `,
          values: [pattern]
        })
      ])

      const checkIn = []
      const checkOut = []
      bookingsRes.rows.forEach((row) => {
        if (row.checkedIn) {
          if (checkOut.length < 5) checkOut.push(row)
        } else {
          if (checkIn.length < 5) checkIn.push(row)
        }
      })

      return {
        checkIn,
        checkOut,
        invoices: invoicesRes.rows
      }
    } catch (error) {
      throw new Error(`Global search : ${error.message}`)
    }
  }

  async getBookingBySource() {
    try {
      const { rows } = await this._pool.query(`
      SELECT
        COALESCE(NULLIF(TRIM(source), ''), 'Lainnya') AS source,
        COUNT(*)::int AS frekuensi
      FROM
        bookings
      WHERE
        checked_in = true
      GROUP BY
        COALESCE(NULLIF(TRIM(source), ''), 'Lainnya')
      ORDER BY
        frekuensi DESC
      `)

      return rows
    } catch (error) {
      throw new Error(`Get booking by source : ${error.message}`)
    }
  }

  async extendRoom(payload) {
    const { bookingId, endDate, roomPrice } = payload
    try {
      const query = {
        text: `
        UPDATE
          bookings
        SET
          end_date = $1,
          total_room = total_room + $2
        WHERE
          id = $3
        `,
        values: [endDate, roomPrice, bookingId]
      }

      await this._pool.query(query)
    } catch (error) {
      throw new Error(`Extend Room : ${error.message}`)
    }
  }

  async payOffBook(payload) {
    const { newPaid, bookingId } = payload

    try {
      const query = {
        text: `
        UPDATE
          bookings
        SET
          paid = paid + $1
        WHERE
          id = $2
        `,
        values: [newPaid, bookingId]
      }

      await this._pool.query(query)
    } catch (error) {
      throw new Error(`Pay off book : ${error.message}`)
    }
  }
}

module.exports = BookingService
