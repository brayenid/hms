const { Pool } = require('pg')

class LogService {
  constructor() {
    this._pool = new Pool()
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
}

module.exports = LogService
