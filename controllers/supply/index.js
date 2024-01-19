const autoBind = require('auto-bind')
const SupplyService = require('../../services/SupplyService')
const LogService = require('../../services/LogService')
const GoodsService = require('../../services/GoodsService')

class SupplyController {
  constructor() {
    this.service = new SupplyService()
    this.logService = new LogService()
    this.goodsService = new GoodsService()

    autoBind(this)
  }

  async addSupply(req, res) {
    const { goods, quantity, price, supplier } = req.body
    const { id: admin } = req.session.user

    try {
      await this.service.addNewSupply({ goods, quantity, price, supplier, admin })
      await this.goodsService.goodsOperation({ goods, quantity }, 'add')
      await this.logService.addLog(`Barang masuk : ${goods} / ${quantity}`, admin)

      return res.status(201).json({
        status: 'success',
        message: 'Barang berhasil masuk'
      })
    } catch (error) {
      return res.status(400).json({
        status: 'fail',
        message: error.message
      })
    }
  }
}

module.exports = SupplyController
