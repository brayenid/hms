const { Pool } = require('pg')

class CancelledTransactionService {
  constructor() {
    this._pool = new Pool()
  }

  async addCancelled(payload) {
    const { bookedBy, startDate, endDate, room, paid, admin } = payload
    console.log({ payload })
    try {
      const query = {
        text: `
        INSERT INTO
            cancelled_books (booked_by, start_date, end_date, room, paid, created_by)
        VALUES
            ($1, $2, $3, $4, $5, $6)
        `,
        values: [bookedBy, startDate, endDate, room, paid, admin]
      }

      await this._pool.query(query)
    } catch (error) {
      throw new Error(`Add cancelled : ${error.message}`)
    }
  }

  async getCancelled(search = '', limit = 20, startDate, endDate) {
    try {
      const query = {
        text: `
        SELECT
            c.booked_by AS "bookedBy",
            c.start_date AS "startDate",
            c.end_date AS "endDate",
            r.number AS "roomNumber",
            c.paid,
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
         AND c.created_at >= $3 AND c.created_at <= $4
        `
        query.values.push(startDate, endDate)
      }

      query.text += ' LIMIT $2'

      const { rows } = await this._pool.query(query)
      return rows
    } catch (error) {
      throw new Error(`Get cancelled : ${error.message}`)
    }
  }
}

module.exports = CancelledTransactionService
