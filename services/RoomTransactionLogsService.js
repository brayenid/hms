const { pool } = require('../db/pool')

class RoomTransactionLogsService {
  constructor() {
    this._pool = pool
  }

  async addRoomTransactionLogs(payload) {
    const { booking, paid } = payload

    try {
      const query = {
        text: `
        INSERT INTO
            room_transaction_logs (booking, paid)
        VALUES
            ($1, $2)
        `,
        values: [booking, paid]
      }

      await this._pool.query(query)
    } catch (error) {
      throw new Error(`Add room transaction logs : ${error.message}`)
    }
  }

  async removeRoomTransactionLogs(bookId) {
    try {
      const query = {
        text: `
        DELETE FROM
          room_transaction_logs
        WHERE
          booking = $1
        `,
        values: [bookId]
      }

      await this._pool.query(query)
    } catch (error) {
      throw new Error(`Remove room transactions logs : ${error.message}`)
    }
  }

  async reverseLatestPayment(bookId) {
    try {
      const netRes = await this._pool.query({
        text: `
        SELECT
          COALESCE(SUM(paid), 0)::int AS net
        FROM
          room_transaction_logs
        WHERE
          booking = $1
        `,
        values: [bookId]
      })

      const currentNet = netRes.rows[0]?.net || 0
      if (currentNet <= 0) {
        return { reversedAmount: 0, remainingPaid: 0 }
      }

      const latestRes = await this._pool.query({
        text: `
        SELECT
          paid
        FROM
          room_transaction_logs
        WHERE
          booking = $1 AND paid > 0
        ORDER BY
          created_at DESC
        LIMIT 1
        `,
        values: [bookId]
      })

      const latestPaid = latestRes.rows[0]?.paid || 0
      const reversedAmount = Math.min(currentNet, latestPaid)

      if (reversedAmount > 0) {
        await this.addRoomTransactionLogs({
          booking: bookId,
          paid: -reversedAmount
        })
      }

      const remainingPaid = Math.max(0, currentNet - reversedAmount)
      return { reversedAmount, remainingPaid }
    } catch (error) {
      throw new Error(`Reverse latest payment : ${error.message}`)
    }
  }

  async reverseAllRemainingPayment(bookId) {
    try {
      const netRes = await this._pool.query({
        text: `
        SELECT
          COALESCE(SUM(paid), 0)::int AS net
        FROM
          room_transaction_logs
        WHERE
          booking = $1
        `,
        values: [bookId]
      })

      const currentNet = netRes.rows[0]?.net || 0
      if (currentNet <= 0) {
        return { reversedAmount: 0, remainingPaid: 0 }
      }

      await this.addRoomTransactionLogs({
        booking: bookId,
        paid: -currentNet
      })

      return { reversedAmount: currentNet, remainingPaid: 0 }
    } catch (error) {
      throw new Error(`Reverse all remaining payment : ${error.message}`)
    }
  }

  async getRoomTransactionsLogs(startDate, endDate, limit = 500, search = '') {
    try {
      const safeLimit = Math.min(Math.max(Number(limit) || 500, 1), 5000)
      const whereClauses = ['(rtl.booking ILIKE $1 OR COALESCE(b.booked_by, \'\') ILIKE $1 OR COALESCE(r.number::text, \'\') ILIKE $1)']
      const values = [`%${search}%`]

      if (startDate && endDate) {
        values.push(startDate, endDate)
        whereClauses.push(`rtl.created_at >= $${values.length - 1}::date AND rtl.created_at < ($${values.length}::date + interval '1 day')`)
      }

      values.push(safeLimit)
      const query = {
        text: `
          SELECT
            rtl.booking,
            rtl.paid,
            rtl.created_at AS date,
            b.booked_by AS "bookedBy",
            r.number AS "roomNumber"
          FROM room_transaction_logs rtl
          LEFT JOIN bookings b ON rtl.booking = b.id
          LEFT JOIN rooms r ON b.room = r.id
          WHERE ${whereClauses.join(' AND ')}
          ORDER BY rtl.created_at ASC
          LIMIT $${values.length}
        `,
        values
      }

      const { rows } = await this._pool.query(query)

      return rows
    } catch (error) {
      throw new Error(`Get room transactions logs : ${error.message}`)
    }
  }

  async getRoomTransactionLogsPaginated(search = '', startDate, endDate, limit = 30, offset = 0) {
    try {
      const safeLimit = Math.min(Math.max(Number(limit) || 30, 1), 100)
      const safeOffset = Math.max(Number(offset) || 0, 0)

      const whereClauses = ['(rtl.booking ILIKE $1 OR COALESCE(b.booked_by, \'\') ILIKE $1 OR COALESCE(r.number::text, \'\') ILIKE $1)']
      const values = [`%${search}%`]

      if (startDate && endDate) {
        values.push(startDate, endDate)
        whereClauses.push(`rtl.created_at >= $${values.length - 1}::date AND rtl.created_at < ($${values.length}::date + interval '1 day')`)
      }

      const whereSql = whereClauses.join(' AND ')

      const aggRes = await this._pool.query({
        text: `
          SELECT
            COUNT(*)::int AS total,
            COALESCE(SUM(rtl.paid), 0)::bigint AS "totalNet",
            COALESCE(SUM(rtl.paid) FILTER (WHERE rtl.paid > 0), 0)::bigint AS "totalIn",
            COALESCE(ABS(SUM(rtl.paid) FILTER (WHERE rtl.paid < 0)), 0)::bigint AS "totalOut"
          FROM room_transaction_logs rtl
          LEFT JOIN bookings b ON rtl.booking = b.id
          LEFT JOIN rooms r ON b.room = r.id
          WHERE ${whereSql}
        `,
        values
      })

      const total = aggRes.rows[0]?.total || 0
      const totalNet = Number(aggRes.rows[0]?.totalNet || 0)
      const totalIn = Number(aggRes.rows[0]?.totalIn || 0)
      const totalOut = Number(aggRes.rows[0]?.totalOut || 0)

      const dataValues = [...values, safeLimit, safeOffset]
      const dataRes = await this._pool.query({
        text: `
          SELECT
            rtl.booking,
            rtl.paid,
            rtl.created_at AS date,
            b.booked_by AS "bookedBy",
            r.number AS "roomNumber"
          FROM room_transaction_logs rtl
          LEFT JOIN bookings b ON rtl.booking = b.id
          LEFT JOIN rooms r ON b.room = r.id
          WHERE ${whereSql}
          ORDER BY rtl.created_at DESC
          LIMIT $${dataValues.length - 1} OFFSET $${dataValues.length}
        `,
        values: dataValues
      })

      return {
        total,
        totalNet,
        totalIn,
        totalOut,
        hasMore: safeOffset + dataRes.rows.length < total,
        logs: dataRes.rows
      }
    } catch (error) {
      throw new Error(`Get room transaction logs paginated : ${error.message}`)
    }
  }
}

module.exports = RoomTransactionLogsService
