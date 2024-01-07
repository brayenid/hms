const autoBind = require('auto-bind')
const DepositService = require('../../services/DepositService')

class DepositController {
  constructor() {
    this.service = new DepositService()

    autoBind(this)
  }

  async putDeposit(req, res) {
    const { price } = req.body
    try {
      await this.service.putDeposit(price)

      return res.status(200).json({
        status: 'success',
        message: 'Harga deposit berhasil dirubah'
      })
    } catch (error) {
      console.log(error)
      return res.status(400).json({
        status: 'fail',
        message: error.message
      })
    }
  }
}

module.exports = DepositController
