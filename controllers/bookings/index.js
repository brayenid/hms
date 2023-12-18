const autoBind = require('auto-bind')
const BookingService = require('../../services/BookService')
const GuestService = require('../../services/GuestService')
const RoomService = require('../../services/RoomService')

class BookingController {
  constructor() {
    this.service = new BookingService()
    this.guestService = new GuestService()
    this.roomService = new RoomService()

    autoBind(this)
  }

  async addBooking(req, res) {
    const { startDate, endDate, guest, room, deposit } = req.body
    const { id } = req.session.user

    const payload = {
      admin: id,
      guest,
      room,
      deposit,
      startDate,
      endDate
    }

    try {
      await this.guestService.getGuestById(guest)
      await this.roomService.getRoomById(room)
      await this.service.addBooking(payload)

      return res.status(201).json({
        status: 'success',
        message: 'Data booking baru berhasil dimasukan'
      })
    } catch (error) {
      return res.status(400).json({
        status: 'fail',
        message: error.message
      })
    }
  }
}

module.exports = BookingController
