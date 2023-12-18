const { Pool } = require('pg')
const idgenerator = require('../globals/idgenerator')

class GuestService {
  constructor() {
    this._pool = new Pool()
  }

  async addGuest(payload) {
    const id = `GUEST-${idgenerator(26)}`
    const { idType, idNumber, name, gender, address } = payload
    try {
      const query = {
        text: `
        INSERT INTO guests (id, identity_type, identity_number, name, gender, address) 
        VALUES($1, $2, $3, $4, $5, $6)`,
        values: [id, idType, idNumber, name, gender, address]
      }

      await this._pool.query(query)
    } catch (error) {
      throw new Error(`Add guest : ${error.message}`)
    }
  }

  async getGuests(search = '', length, limit = 20) {
    let query
    if (length === 'full') {
      query = {
        text: `
        SELECT id, identity_type AS "idType", identity_number AS "idNumber", name, gender, address, created_at AS "createdAt"
        FROM guests 
        WHERE identity_number ILIKE $1 OR name ILIKE $1
        LIMIT $2`,
        values: [`%${search}%`, Number(limit)]
      }
    } else {
      query = {
        text: `
        SELECT id, name, address
        FROM guests
        WHERE name ILIKE $1
        LIMIT 10`,
        values: [`%${search}%`]
      }
    }
    try {
      const { rows } = await this._pool.query(query)

      return rows
    } catch (error) {
      throw new Error(`Get guests : ${error.message}`)
    }
  }

  async deleteGuestById(id) {
    try {
      await this.getGuestById(id)
      const query = {
        text: 'DELETE FROM guests WHERE id = $1',
        values: [id]
      }

      await this._pool.query(query)
    } catch (error) {
      throw new Error(`Delete guest : ${error.message}`)
    }
  }

  async getGuestById(id) {
    const query = {
      text: `
      SELECT *
      FROM guests
      WHERE id = $1
      LIMIT 1`,
      values: [id]
    }
    try {
      const { rows, rowCount } = await this._pool.query(query)
      if (!rowCount) {
        throw new Error('Tamu tidak ditemukan')
      }
      return rows[0]
    } catch (error) {
      throw new Error(error.message)
    }
  }
}

module.exports = GuestService
