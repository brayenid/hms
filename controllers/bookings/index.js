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
      await this.service.getBookInfo({ startDate, endDate, room })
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

  async getBookingInfo(req, res) {
    const { start, end, room } = req.query
    try {
      await this.roomService.getRoomById(room)
      await this.service.getBookInfo({
        startDate: start,
        endDate: end,
        room
      })

      return res.status(200).json({
        status: 'success',
        message: 'Kamar ini tersedia'
      })
    } catch (error) {
      return res.status(400).json({
        status: 'fail',
        message: error.message
      })
    }
  }

  async getBookingInfoByRoom(req, res) {
    const { roomId } = req.params

    try {
      const response = await this.service.getBookInfoByRoom(roomId)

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

  async getBookingInfoByDate(req, res) {
    const { start, end } = req.query
    try {
      const response = await this.service.getBookInfoByDate(start, end)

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

module.exports = BookingController
