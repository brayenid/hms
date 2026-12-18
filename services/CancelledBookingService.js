const { pool } = require('../db/pool')

class CancelledTransactionService {
  constructor() {
    this._pool = pool
  }

  async addCancelled(payload) {
    const { bookedBy, startDate, endDate, room, paid, admin, deposit } = payload
    try {
      const query = {
        text: `
        INSERT INTO
            cancelled_books (booked_by, start_date, end_date, room, paid, created_by, deposit)
        VALUES
            ($1, $2, $3, $4, $5, $6, $7)
        `,
        values: [bookedBy, startDate, endDate, room, paid, admin, deposit]
      }

      await this._pool.query(query)
    } catch (error) {
      throw new Error(`Add cancelled : ${error.message}`)
    }
  }

  async getCancelled(search = '', limit = 20, startDate, endDate, sort = 'DESC') {
    try {
      const query = {
        text: `
        SELECT
            c.booked_by AS "bookedBy",
            c.start_date AS "startDate",
            c.end_date AS "endDate",
            r.number AS "roomNumber",
            c.paid,
            c.deposit,
            a.name AS "adminName",
            c.created_at AS "cancelDate"
        FROM
            cancelled_books c
        JOIN
            rooms r
        ON
            c.room = r.id
        JOIN
            accounts a
        ON
            c.created_by = a.id
        WHERE
            c.booked_by ILIKE $1
        `,
        values: [`%${search}%`, limit]
      }

      if (startDate && endDate) {
        query.text += `
         AND c.created_at >= $3::date AND c.created_at < ($4::date + interval '1 day')
        `
        query.values.push(startDate, endDate)
      }

      if (sort === 'ASC') {
        query.text += `
         ORDER BY 
          c.created_at
        ASC
        LIMIT $2
        `
      } else if (sort === 'DESC') {
        query.text += `
        ORDER BY 
         c.created_at
        DESC
        LIMIT $2
        `
      }

      const { rows } = await this._pool.query(query)
      return rows
    } catch (error) {
      throw new Error(`Get cancelled : ${error.message}`)
    }
  }

  async getCancelledPaginated(search = '', limit = 20, offset = 0, startDate, endDate, sort = 'DESC') {
    try {
      const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100)
      const safeOffset = Math.max(Number(offset) || 0, 0)
      const orderDir = sort === 'ASC' ? 'ASC' : 'DESC'

      const whereClauses = ['(c.booked_by ILIKE $1 OR r.number::text ILIKE $1)']
      const values = [`%${search}%`]

      if (startDate && endDate) {
        values.push(startDate, endDate)
        whereClauses.push(`c.created_at >= $${values.length - 1}::date AND c.created_at < ($${values.length}::date + interval '1 day')`)
      }

      const whereSql = whereClauses.join(' AND ')

      const aggRes = await this._pool.query({
        text: `
          SELECT
            COUNT(*)::int AS total,
            COALESCE(SUM(c.paid), 0)::bigint AS "totalPaid",
            COALESCE(SUM(c.deposit), 0)::bigint AS "totalDeposit"
          FROM cancelled_books c
          JOIN rooms r ON c.room = r.id
          JOIN accounts a ON c.created_by = a.id
          WHERE ${whereSql}
        `,
        values
      })

      const total = aggRes.rows[0]?.total || 0
      const totalPaid = Number(aggRes.rows[0]?.totalPaid || 0)
      const totalDeposit = Number(aggRes.rows[0]?.totalDeposit || 0)

      const dataValues = [...values, safeLimit, safeOffset]
      const dataRes = await this._pool.query({
        text: `
          SELECT
            c.booked_by AS "bookedBy",
            c.start_date AS "startDate",
            c.end_date AS "endDate",
            r.number AS "roomNumber",
            c.paid,
            c.deposit,
            a.name AS "adminName",
            c.created_at AS "cancelDate"
          FROM cancelled_books c
          JOIN rooms r ON c.room = r.id
          JOIN accounts a ON c.created_by = a.id
          WHERE ${whereSql}
          ORDER BY c.created_at ${orderDir}
          LIMIT $${dataValues.length - 1} OFFSET $${dataValues.length}
        `,
        values: dataValues
      })

      return {
        total,
        totalPaid,
        totalDeposit,
        hasMore: safeOffset + dataRes.rows.length < total,
        cancels: dataRes.rows
      }
    } catch (error) {
      throw new Error(`Get cancelled paginated : ${error.message}`)
    }
  }
}

module.exports = CancelledTransactionService
