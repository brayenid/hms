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
    const { startDate, endDate, guest, room, checkedIn, paid, deposit, bookedBy, totalPrice } = req.body
    const { id } = req.session.user

    const payload = {
      admin: id,
      guest,
      room,
      checkedIn,
      paid,
      deposit,
      bookedBy,
      startDate,
      endDate
    }

    try {
      if (checkedIn) {
        if (paid < totalPrice && deposit < 100000) {
          throw new Error('Pembayaran wajib lunas untuk dapat langsung check-in, termasuk deposit Rp.100.000')
        }
        if (guest === '0') {
          throw new Error('Data tamu wajib dimasukan untuk dapat langsung check-in')
        }
      }
      if (guest && guest !== '0') {
        await this.guestService.getGuestById(guest)
      }
      await this.roomService.getRoomById(room)
      await this.service.getBookInfo({ startDate, endDate, room })
      await this.roomService.checkRoomCleanliness(room)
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

  async patchBooking(req, res) {
    const { deposit } = req.body
    const { id: adminId } = req.session.user
    const { bookId } = req.params
    const payload = {
      deposit,
      admin: adminId,
      id: bookId
    }

    try {
      await this.service.patchBooking(payload)

      return res.status(200).json({
        status: 'success',
        message: 'Data booking berhasil diubah'
      })
    } catch (error) {
      return res.status(400).json({
        status: 'fail',
        message: error.message
      })
    }
  }

  async removeBooking(req, res) {
    const { bookId } = req.params

    try {
      await this.service.getBookInfoById(bookId)
      await this.service.removeBooking(bookId)

      return res.status(200).json({
        status: 'success',
        message: 'Booking berhasil dihapus'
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
