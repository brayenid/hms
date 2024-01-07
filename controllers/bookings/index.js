const autoBind = require('auto-bind')
const BookingService = require('../../services/BookService')
const GuestService = require('../../services/GuestService')
const RoomService = require('../../services/RoomService')
const LogService = require('../../services/LogService')

class BookingController {
  constructor() {
    this.service = new BookingService()
    this.guestService = new GuestService()
    this.roomService = new RoomService()
    this.logService = new LogService()

    autoBind(this)
  }

  async addBooking(req, res) {
    const {
      startDate,
      endDate,
      guest,
      room,
      checkedIn,
      paid,
      deposit,
      bookedBy,
      totalPrice,
      totalRoom,
      totalExtra,
      extraPerson,
      extraBed,
      extraBreakfast,
      extraDecor
    } = req.body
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
      endDate,
      totalRoom,
      totalExtra,
      extraPerson,
      extraBed,
      extraBreakfast,
      extraDecor
    }

    try {
      if (checkedIn) {
        if (paid < totalPrice || Number(deposit) < 100000) {
          throw new Error('Pembayaran wajib lunas untuk dapat langsung check-in, termasuk deposit Rp.100.000')
        }
        if (guest === '0') {
          throw new Error('Data nama tamu yang langsung check-in wajib diisi dengan tamu terdaftar')
        }
      }
      if (guest && guest !== '0') {
        await this.guestService.getGuestById(guest)
      }
      await this.roomService.getRoomById(room)
      await this.service.getBookInfo({ startDate, endDate, room })
      await this.roomService.checkRoomCleanliness(room, checkedIn)
      await this.service.addBooking(payload)
      if (checkedIn) {
        await this.logService.addLog(`Booking baru : ${bookedBy} (Direct_Check-In)`, id)
      } else {
        await this.logService.addLog(`Booking baru : ${bookedBy}`, id)
      }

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

  async getBookingById(req, res) {
    const { bookId } = req.params

    try {
      const response = await this.service.getBookInfoById(bookId)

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

  async getBookInfoByCheckIn(req, res) {
    const { limit, start, end, search } = req.query
    try {
      const response = await this.service.getBookInfoByCheckIn(limit, start, end, search)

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
    const { id } = req.session.user

    try {
      const { bookedBy } = await this.service.getBookInfoById(bookId)
      await this.service.removeBooking(bookId)
      await this.logService.addLog(`Penghapusan booking : ${bookedBy}`, id)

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
