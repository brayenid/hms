const autoBind = require('auto-bind')
const GuestService = require('../../services/GuestService')

class GuestController {
  constructor() {
    this.service = new GuestService()

    autoBind(this)
  }

  async addGuest(req, res) {
    const { id: adminId } = req.session.user
    const { idType, idNumber, name, gender, address, city, nationality } = req.body
    const payload = {
      idType,
      idNumber,
      name,
      gender,
      address,
      city,
      nationality,
      admin: adminId
    }
    try {
      await this.service.addGuest(payload)

      return res.status(200).json({
        status: 'success',
        message: 'Tamu berhasil ditambahkan'
      })
    } catch (error) {
      return res.status(400).json({
        status: 'fail',
        message: error.message
      })
    }
  }

  async getGuests(req, res) {
    const { search, length, limit } = req.query
    try {
      const response = await this.service.getGuests(search, length, limit)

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

  async removeGuest(req, res) {
    const { guestId } = req.params

    try {
      await this.service.deleteGuestById(guestId)

      return res.status(200).json({
        status: 'success',
        message: 'Tamu telah dihapus'
      })
    } catch (error) {
      return res.status(400).json({
        status: 'fail',
        message: error.message
      })
    }
  }
}

module.exports = GuestController
