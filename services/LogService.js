const { pool } = require('../db/pool')

class LogService {
  constructor() {
    this._pool = pool
  }

  async addLog(cases, admin) {
    if (!cases) throw new Error('MISSED_CASES')
    if (!admin) throw new Error('MISSED_ADMIN')

    try {
      const query = {
        text: `
        INSERT INTO logs (cases, created_by)
        VALUES ($1, $2)`,
        values: [cases, admin]
      }

      await this._pool.query(query)
    } catch (error) {
      throw new Error(`Add log : ${error.message}`)
    }
  }

  async getLogs(limit = 20) {
    try {
      const query = {
        text: `
        SELECT 
          logs.cases, 
          accounts.name AS "createdBy", 
          logs.created_at AS "createdAt"
        FROM 
          logs
        JOIN
          accounts
        ON
          logs.created_by = accounts.id
        ORDER BY
          logs.created_at DESC
        LIMIT $1
        `,
        values: [limit]
      }
      const { rows } = await this._pool.query(query)
      return rows
    } catch (error) {
      throw new Error(`Get logs : ${error.message}`)
    }
  }

  async removeAllLogs() {
    try {
      const { rowCount } = await this._pool.query('DELETE FROM logs WHERE 1 = 1')
      return rowCount
    } catch (error) {
      throw new Error(`Remove all logs : ${error.message}`)
    }
  }

  async removeLogsOlderThan(days) {
    const safeDays = Math.max(parseInt(days, 10) || 0, 0)
    if (safeDays <= 0) {
      return this.removeAllLogs()
    }
    try {
      const { rowCount } = await this._pool.query({
        text: "DELETE FROM logs WHERE created_at < NOW() - ($1 || ' days')::interval",
        values: [safeDays]
      })
      return rowCount
    } catch (error) {
      throw new Error(`Remove logs older than ${safeDays} days : ${error.message}`)
    }
  }

  async getLogsPaginated(search = '', admin = '', startDate, endDate, limit = 30, offset = 0) {
    try {
      const safeLimit = Math.min(Math.max(Number(limit) || 30, 1), 100)
      const safeOffset = Math.max(Number(offset) || 0, 0)

      const whereClauses = ['(logs.cases ILIKE $1 OR accounts.name ILIKE $1)']
      const values = [`%${search}%`]

      if (admin) {
        values.push(admin)
        whereClauses.push(`logs.created_by = $${values.length}`)
      }

      if (startDate && endDate) {
        values.push(startDate, endDate)
        whereClauses.push(`logs.created_at >= $${values.length - 1} AND logs.created_at <= ($${values.length}::date + interval '1 day')`)
      }

      const whereSql = whereClauses.join(' AND ')

      const countRes = await this._pool.query({
        text: `
          SELECT COUNT(*)::int AS total
          FROM logs
          JOIN accounts ON logs.created_by = accounts.id
          WHERE ${whereSql}
        `,
        values
      })
      const total = countRes.rows[0]?.total || 0

      const dataValues = [...values, safeLimit, safeOffset]
      const dataRes = await this._pool.query({
        text: `
          SELECT
            logs.cases,
            accounts.name AS "createdBy",
            accounts.role AS "adminRole",
            logs.created_at AS "createdAt"
          FROM logs
          JOIN accounts ON logs.created_by = accounts.id
          WHERE ${whereSql}
          ORDER BY logs.created_at DESC
          LIMIT $${dataValues.length - 1} OFFSET $${dataValues.length}
        `,
        values: dataValues
      })

      return {
        total,
        hasMore: safeOffset + dataRes.rows.length < total,
        logs: dataRes.rows
      }
    } catch (error) {
      throw new Error(`Get logs paginated : ${error.message}`)
    }
  }
}

module.exports = LogService
