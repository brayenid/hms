const autoBind = require('auto-bind')
const SupplyService = require('../../services/SupplyService')
const LogService = require('../../services/LogService')
const GoodsService = require('../../services/GoodsService')
const { minuteDifference } = require('../../globals/helper')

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
      const { name } = await this.goodsService.getGoodsById(goods)
      await this.logService.addLog(`Suplai barang masuk : ${name} / ${quantity}`, admin)

      if (quantity < 0) {
        return res.status(201).json({
          status: 'success',
          message: 'Stok diperbaharui. Kuantitas minus akan mengurangi stok saat ini'
        })
      }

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

  async removeSupply(req, res) {
    const { id } = req.params
    const { id: admin, role } = req.session.user

    try {
      const { createdAt, quantity } = await this.service.getSupplyById(id)
      if (minuteDifference(createdAt, 120) && role !== 'sudo') {
        throw new Error(
          'Data suplai barang yang telah dibuat lebih dari 120 menit yang lalu tidak dapat dihapus. Hubungi Super Admin.'
        )
      }

      const { goods } = await this.service.deleteSupply(id)
      await this.goodsService.goodsOperation({ goods, quantity }, 'min')
      await this.logService.addLog(`Suplai barang dihapus : ${goods} / ${quantity}`, admin)

      return res.status(200).json({
        status: 'success',
        message: 'Data suplai barang berhasil dihapus, dan stok barang berhasil dikurangi'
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
