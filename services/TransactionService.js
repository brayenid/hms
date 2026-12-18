const { invoiceNumberGenerator } = require('../globals/invoicegenerator')
const { pool } = require('../db/pool')

class TransactionService {
  constructor() {
    this._pool = pool
  }

  async addTransaction(payload) {
    const { bookingId, totalRoom, totalExtra, totalFines, totalSales, discount, admin } = payload
    const latestInvoice = await this._getLatestInvoice()
    const invoiceNumber = invoiceNumberGenerator(latestInvoice)

    try {
      const query = {
        text: `
        INSERT INTO 
        settled_transactions (id, booking, total_room, total_extra, total_fines, total_sales, created_by, updated_by, discount)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $7, $8)
        `,
        values: [invoiceNumber, bookingId, totalRoom, totalExtra, totalFines, totalSales, admin, discount]
      }

      await this._pool.query(query)
      return invoiceNumber
    } catch (error) {
      throw new Error(`Add transaction : ${error.message}`)
    }
  }

  async removeTransactionById(id) {
    try {
      const query = {
        text: `
        DELETE FROM
          settled_transactions
        WHERE
          id = $1
        `,
        values: [id]
      }

      await this._pool.query(query)
    } catch (error) {
      throw new Error(`Remove transaction : ${error.message}`)
    }
  }

  async getTransactionsPaginated(limit = 20, offset = 0, search = '', startDate, endDate) {
    try {
      const parsedLimit = Math.max(1, parseInt(limit, 10) || 20)
      const parsedOffset = Math.max(0, parseInt(offset, 10) || 0)
      const values = [`%${search || ''}%`]
      let whereClause =
        "WHERE (t.id ILIKE $1 OR COALESCE(g.name, '') ILIKE $1 OR b.id ILIKE $1 OR b.booked_by ILIKE $1)"

      if (startDate || endDate) {
        values.push(startDate || '1900-01-01', endDate || '2999-12-31')
        whereClause += ` AND b.start_date >= $${values.length - 1} AND b.end_date <= $${values.length}`
      }

      const countQuery = {
        text: `
        SELECT COUNT(*)::int AS total
        FROM settled_transactions t
        JOIN bookings b ON t.booking = b.id
        LEFT JOIN guests g ON b.guest = g.id
        ${whereClause}
        `,
        values: [...values]
      }

      const dataValues = [...values, parsedLimit, parsedOffset]
      const dataQuery = {
        text: `
        SELECT
          t.id,
          COALESCE(g.name, 'Nama Kosong') AS name,
          b.booked_by AS "bookedBy",
          b.start_date AS "startDate",
          b.end_date AS "endDate",
          t.created_at AS "settledDate"
        FROM settled_transactions t
        JOIN bookings b ON t.booking = b.id
        LEFT JOIN guests g ON b.guest = g.id
        ${whereClause}
        ORDER BY t.created_at DESC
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
        transactions: dataRes.rows
      }
    } catch (error) {
      throw new Error(`Get transactions paginated : ${error.message}`)
    }
  }

  async getTransactions(limit = 25, search = '', startDate, endDate) {
    try {
      const query = {
        text: `
        SELECT
          t.id,
          COALESCE(g.name, 'Nama Kosong') AS name,
          b.booked_by AS "bookedBy",
          b.start_date AS "startDate",
          b.end_date AS "endDate",
          t.created_at AS "settledDate"
        FROM 
          settled_transactions t
        JOIN 
          bookings b
        ON 
          t.booking = b.id
        LEFT JOIN 
          guests g
        ON 
          b.guest = g.id
        WHERE
          (t.id ILIKE $1 OR g.name ILIKE $1 OR b.id ILIKE $1 OR b.booked_by ILIKE $1)
        `,
        values: [`%${search}%`, limit]
      }

      if (startDate && endDate) {
        query.text += 'AND b.start_date >= $3 AND b.end_date <= $4'
        query.values.push(startDate, endDate)
      }

      query.text += ' ORDER BY t.created_at DESC LIMIT $2'

      const { rows } = await this._pool.query(query)

      return rows
    } catch (error) {
      throw new Error(`Get transactions : ${error.message}`)
    }
  }

  async getTransactionById(id) {
    try {
      const query = {
        text: `
        SELECT
          t.id,
          g.name,
          g.address,
          g.city,
          b.id AS "bookingId",
          b.booked_by AS "bookedBy",
          b.start_date AS "startDate",
          b.end_date AS "endDate",
          b.source,
          t.total_fines AS "totalFines",
          t.total_room AS "totalRoom",
          t.total_extra AS "totalExtra",
          t.total_sales AS "totalSales",
          t.discount,
          b.paid,
          r.number,
          r.bed,
          r.smoking,
          rc.category,
          rc.price AS "roomPrice",
          b.created_at AS "bookedAt",
          t.created_at AS "settledDate",
          a.name AS "adminName"
        FROM 
          settled_transactions t
        JOIN 
          bookings b
        ON 
          t.booking = b.id
        JOIN 
          guests g
        ON 
          b.guest = g.id
        JOIN
          rooms r
        ON
          b.room = r.id
        JOIN
          rooms_cat rc
        ON
          r.category = rc.id
        JOIN
          accounts a
        ON
          t.created_by = a.id
        WHERE
          t.id = $1
        LIMIT 1
        `,
        values: [id]
      }

      const { rows } = await this._pool.query(query)

      return rows[0]
    } catch (error) {
      throw new Error(`Get transaction by id : ${error.message}`)
    }
  }

  async getTransactionsFreq(limit = 12) {
    try {
      const query = {
        text: `
        SELECT
          TO_CHAR(created_at, 'mm') AS "month",
          COUNT(*) AS "transaction_freq"
        FROM
          settled_transactions
        WHERE
          EXTRACT(year FROM created_at) = EXTRACT(year FROM CURRENT_DATE)
        GROUP BY
          month
        ORDER BY
          month
        LIMIT $1
        `,
        values: [limit]
      }

      const { rows } = await this._pool.query(query)

      return rows
    } catch (error) {
      throw new Error(`Get transaction freq : ${error.message}`)
    }
  }

  async getTransactionsTotal(limit = 12) {
    try {
      const query = {
        text: `
        SELECT
        TO_CHAR(created_at, 'mm') AS "month",
        SUM(s.total_room + s.total_extra + s.total_fines + s.total_sales - s.discount) AS "transactionTotal"
        FROM
          settled_transactions s
        WHERE
          EXTRACT(year FROM created_at) = EXTRACT(year FROM CURRENT_DATE)
        GROUP BY
          month
        ORDER BY
          month
        LIMIT $1;
        `,
        values: [limit]
      }

      const { rows } = await this._pool.query(query)

      return rows
    } catch (error) {
      throw new Error(`Get transaction freq : ${error.message}`)
    }
  }

  async transactionsReport(limit = 50, search = '', startDate, endDate, sort = 'DESC') {
    try {
      const query = {
        text: `
          SELECT
            t.id,
            r.number,
            b.start_date AS "startDate",
            b.end_date AS "endDate",
            b.source,
            t.total_room AS "totalRoom",
            t.total_extra AS "totalExtra",
            t.total_fines AS "totalFines",
            t.total_sales AS "totalSales",
            t.discount,
            t.total_room + t.total_extra + t.total_fines + t.total_sales - t.discount AS "grandTotal",
            t.created_at AS "settledDate",
            a.name AS "admin"
          FROM 
            settled_transactions t
          JOIN 
            bookings b
          ON 
            t.booking = b.id
          JOIN
            rooms r
          ON 
            b.room = r.id
          JOIN 
            accounts a
          ON
            t.created_by = a.id
          WHERE
            (t.id ILIKE $1 OR b.id ILIKE $1)
          `,
        values: [`%${search}%`, limit]
      }

      if (startDate && endDate) {
        query.text += " AND t.created_at >= $3::date AND t.created_at < ($4::date + interval '1 day')"
        query.values.push(startDate, endDate)
      }

      if (sort === 'ASC') {
        query.text += `
         ORDER BY 
          t.created_at
        ASC
        LIMIT $2
        `
      } else if (sort === 'DESC') {
        query.text += `
        ORDER BY 
         t.created_at
        DESC
        LIMIT $2
        `
      }

      const { rows } = await this._pool.query(query)

      return rows
    } catch (error) {
      throw new Error(`Get transactions report : ${error.message}`)
    }
  }

  async _getLatestInvoice() {
    try {
      const { rows, rowCount } = await this._pool.query(`
      SELECT id FROM settled_transactions ORDER BY id DESC LIMIT 1
      `)
      if (!rowCount) {
        return 'INV-ORB-0000000'
      }
      return rows[0].id
    } catch (error) {
      throw new Error(`Get latest invoice : ${error.message}`)
    }
  }

  async getAnalyticsSummary(year) {
    const targetYear = parseInt(year, 10) || new Date().getFullYear()
    try {
      const yearsQuery = `
        SELECT DISTINCT EXTRACT(YEAR FROM created_at)::int AS year
        FROM settled_transactions
        ORDER BY year DESC
      `

      const monthlyQuery = {
        text: `
        SELECT
          EXTRACT(MONTH FROM created_at)::int AS month,
          COUNT(*)::int AS freq,
          COALESCE(SUM(total_room), 0)::bigint AS "totalRoom",
          COALESCE(SUM(total_extra), 0)::bigint AS "totalExtra",
          COALESCE(SUM(total_fines), 0)::bigint AS "totalFines",
          COALESCE(SUM(total_sales), 0)::bigint AS "totalSales",
          COALESCE(SUM(discount), 0)::bigint AS discount,
          COALESCE(SUM(total_room + total_extra + total_fines + total_sales - discount), 0)::bigint AS "grandTotal"
        FROM settled_transactions
        WHERE EXTRACT(YEAR FROM created_at) = $1
        GROUP BY EXTRACT(MONTH FROM created_at)
        ORDER BY month ASC
        `,
        values: [targetYear]
      }

      const sourceQuery = {
        text: `
        SELECT
          COALESCE(NULLIF(TRIM(b.source), ''), 'Lainnya') AS source,
          COUNT(*)::int AS freq,
          COALESCE(SUM(t.total_room + t.total_extra + t.total_fines + t.total_sales - t.discount), 0)::bigint AS "grandTotal"
        FROM settled_transactions t
        JOIN bookings b ON t.booking = b.id
        WHERE EXTRACT(YEAR FROM t.created_at) = $1
        GROUP BY COALESCE(NULLIF(TRIM(b.source), ''), 'Lainnya')
        ORDER BY "grandTotal" DESC
        `,
        values: [targetYear]
      }

      const [yearsRes, monthlyRes, sourceRes] = await Promise.all([
        this._pool.query(yearsQuery),
        this._pool.query(monthlyQuery),
        this._pool.query(sourceQuery)
      ])

      const monthly = Array.from({ length: 12 }, (_, idx) => ({
        month: idx + 1,
        freq: 0,
        totalRoom: 0,
        totalExtra: 0,
        totalFines: 0,
        totalSales: 0,
        discount: 0,
        grandTotal: 0
      }))

      monthlyRes.rows.forEach((row) => {
        const i = Number(row.month) - 1
        if (i >= 0 && i < 12) {
          monthly[i] = {
            month: Number(row.month),
            freq: Number(row.freq) || 0,
            totalRoom: Number(row.totalRoom) || 0,
            totalExtra: Number(row.totalExtra) || 0,
            totalFines: Number(row.totalFines) || 0,
            totalSales: Number(row.totalSales) || 0,
            discount: Number(row.discount) || 0,
            grandTotal: Number(row.grandTotal) || 0
          }
        }
      })

      const totals = monthly.reduce(
        (acc, m) => ({
          freq: acc.freq + m.freq,
          totalRoom: acc.totalRoom + m.totalRoom,
          totalExtra: acc.totalExtra + m.totalExtra,
          totalFines: acc.totalFines + m.totalFines,
          totalSales: acc.totalSales + m.totalSales,
          discount: acc.discount + m.discount,
          grandTotal: acc.grandTotal + m.grandTotal
        }),
        { freq: 0, totalRoom: 0, totalExtra: 0, totalFines: 0, totalSales: 0, discount: 0, grandTotal: 0 }
      )

      const availableYears = yearsRes.rows.map((r) => r.year)
      if (!availableYears.includes(targetYear)) availableYears.unshift(targetYear)

      return {
        year: targetYear,
        availableYears,
        totals,
        monthly,
        bySource: sourceRes.rows.map((r) => ({
          source: r.source,
          freq: Number(r.freq) || 0,
          grandTotal: Number(r.grandTotal) || 0
        }))
      }
    } catch (error) {
      throw new Error(`Get analytics summary : ${error.message}`)
    }
  }
}

module.exports = TransactionService
