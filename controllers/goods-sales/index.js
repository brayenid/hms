const autoBind = require('auto-bind')
const GoodsSalesService = require('../../services/GoodsSalesService')
const GoodsService = require('../../services/GoodsService')

class GoodSalesController {
  constructor() {
    this.service = new GoodsSalesService()
    this.goodsService = new GoodsService()

    autoBind(this)
  }

  async addGoodsSales(req, res) {
    const { booking, goods, quantity } = req.body
    const { id: admin } = req.session.user

    try {
      const goodsDetail = await this.goodsService.getGoodsById(goods)
      if (goodsDetail.stock < 1) {
        throw new Error('Stok barang habis')
      }
      await this.service.addGoodsSales({ booking, goods, quantity, admin })
      await this.goodsService.goodsOperation({ goods, quantity }, 'min')

      return res.status(201).json({
        status: 'success',
        message: 'Barang berhasil dibeli'
      })
    } catch (error) {
      return res.status(400).json({
        status: 'fail',
        message: error.message
      })
    }
  }

  async getGoodsSales(req, res) {
    const { limit } = req.query
    try {
      const response = await this.service.getGoodsSales(limit)

      return res.status(200).json({
        status: 'success',
        data: response
      })
    } catch (error) {
      return res.status(400).json({
        status: ' fail',
        message: error.message
      })
    }
  }

  async getGoodsSalesByBooking(req, res) {
    const { bookingId } = req.params

    try {
      const response = await this.service.getGoodsSalesByBooking(bookingId)

      return res.status(200).json({
        status: 'success',
        data: response
      })
    } catch (error) {
      return res.status(400).json({
        status: 'fail',
        message: error.message
      })
    }
  }
}

module.exports = GoodSalesController
