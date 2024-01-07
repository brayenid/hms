const RoomCatService = require('../../../services/RoomCatService')
const RoomService = require('../../../services/RoomService')
const nationalities = require('../../../globals/nationalities')
const BookingService = require('../../../services/BookService')
const ExtraPriceService = require('../../../services/ExtraPriceService')
const DepositService = require('../../../services/DepositService')

const bookingService = new BookingService()
const roomService = new RoomService()
const roomCatService = new RoomCatService()
const extraPriceService = new ExtraPriceService()
const depositService = new DepositService()

class Dashboard {
  main(req, res) {
    res.render('index.ejs', {
      title: 'Dashboard'
    })
  }

  login(req, res) {
    res.render('login.ejs', {
      layout: 'partials/auth-layout',
      title: 'Masuk Akun Anda'
    })
  }

  roomCategory(req, res) {
    res.render('room-cat.ejs', {
      title: 'Tambahkan Kategori Kamar'
    })
  }

  async roomCategoryDetail(req, res) {
    const roomCatService = new RoomCatService()
    const { roomId } = req.params

    try {
      const data = await roomCatService.getRoomById(roomId)
      res.render('room-cat-detail.ejs', {
        title: 'Edit kategori',
        data
      })
    } catch (error) {
      res.redirect('/category')
    }
  }

  room(req, res) {
    res.render('room.ejs', {
      title: 'Tambahkan Kamar Baru',
      query: req.query
    })
  }

  async roomDetail(req, res) {
    const roomService = new RoomService()
    const { roomId } = req.params

    try {
      const data = await roomService.getRoomById(roomId)
      res.render('room-detail.ejs', {
        title: 'Edit Kamar',
        data
      })
    } catch (error) {
      res.redirect('/category')
    }
  }

  async booking(req, res) {
    const extraPriceService = new ExtraPriceService()
    const extraPrice = await extraPriceService.getExtraPrice()

    const prices = {
      person: 0,
      bed: 0,
      breakfast: 0
    }

    /* eslint-disable no-prototype-builtins */
    extraPrice.forEach((data) => {
      const { extra, price } = data
      if (prices.hasOwnProperty(extra)) {
        prices[extra] = price
      }
    })

    res.render('booking.ejs', {
      title: 'Tambahkan Data Booking Baru',
      person: prices.person,
      bed: prices.bed,
      breakfast: prices.breakfast
    })
  }

  guestsPopup(req, res) {
    res.render('guest-popup.ejs', {
      layout: 'partials/auth-layout',
      title: 'Tambahkan Tamu Baru',
      nationalities
    })
  }

  checkIn(req, res) {
    res.render('check-in', {
      title: 'Daftar Check-In Yang Akan Datang',
      query: req.query
    })
  }

  async checkInDetail(req, res) {
    const extraPrice = await extraPriceService.getExtraPrice()

    const prices = {
      person: 0,
      bed: 0,
      breakfast: 0
    }

    /* eslint-disable no-prototype-builtins */
    extraPrice.forEach((data) => {
      const { extra, price } = data
      if (prices.hasOwnProperty(extra)) {
        prices[extra] = price
      }
    })

    const { id } = req.params
    const setIDDatestyle = (input) => {
      return input.split('-').reverse().join('-')
    }

    try {
      const detail = await bookingService.getBookInfoById(id)
      const { number, bed, smoking, category: roomCat } = await roomService.getRoomById(detail.room)
      const { category } = await roomCatService.getRoomById(roomCat)

      detail.startDateReverse = setIDDatestyle(detail.startDate)
      detail.endDateReverse = setIDDatestyle(detail.endDate)
      detail.room = number
      detail.bed = bed
      detail.smoking = smoking
      detail.roomCat = category

      res.render('check-in-detail', {
        title: 'Atur Check-In tamu',
        detail,
        params: id,
        person: prices.person,
        bed: prices.bed,
        breakfast: prices.breakfast
      })
    } catch (error) {
      res.redirect('/checkin')
    }
  }

  async extraPrice(req, res) {
    const extraPriceService = new ExtraPriceService()
    const extraPrice = await extraPriceService.getExtraPrice()

    res.render('extra-price.ejs', {
      title: 'Atur Harga Ekstra Kamar',
      extraPrice
    })
  }

  async deposit(req, res) {
    const currentDeposit = await depositService.getDeposit()
    res.render('deposit.ejs', {
      title: 'Atur Harga Deposit',
      currentDeposit
    })
  }
}

module.exports = Dashboard
