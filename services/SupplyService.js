const { Pool } = require('pg')

class SupplyService {
  constructor() {
    this._pool = new Pool()
  }

  async addNewSupply(payload) {
    const { goods, quantity, price, supplier, admin } = payload

    try {
      const query = {
        text: `
            INSERT INTO
                goods_supply (goods, quantity, price, supplier, created_by, updated_by)
            VALUES
                ($1, $2, $3, $4, $5, $5)
            `,
        values: [goods, quantity, price, supplier, admin]
      }

      await this._pool.query(query)
    } catch (error) {
      throw new Error(`Add new supply : ${error.message}`)
    }
  }

  async getSupplies(search = '', limit = 50, startDate, endDate) {
    try {
      const query = {
        text: `
            SELECT
                g.name,
                s.quantity,
                s.price,
                s.supplier,
                s.created_by AS "admin",
                s.created_at AS "settledDate"
            FROM
                goods_supply s
            JOIN
                goods g
            ON
                s.goods = g.id
            WHERE
                (g.name ILIKE $1 OR s.supplier ILIKE $1)
           
            `,
        values: [`%${search}%`, limit]
      }

      if (startDate && endDate) {
        query.text += `
         AND s.created_at >= $3 AND s.created_at <= $4
        `
        query.values.push(startDate, endDate)
      }

      query.text += ` 
      ORDER BY 
        s.created_at
      DESC 
      LIMIT $2
      `

      const { rows } = await this._pool.query(query)

      return rows
    } catch (error) {
      throw new Error(`Get all supplies : ${error.message}`)
    }
  }
}

module.exports = SupplyService
