const RoomCatService = require('../../../services/RoomCatService')
const RoomService = require('../../../services/RoomService')
const nationalities = require('../../../globals/nationalities')
const BookingService = require('../../../services/BookService')
const ExtraPriceService = require('../../../services/ExtraPriceService')
const DepositService = require('../../../services/DepositService')
const GuestService = require('../../../services/GuestService')
const TransactionService = require('../../../services/TransactionService')
const GoodsSalesService = require('../../../services/GoodsSalesService')
const { addSeparator, calculateNights } = require('../../../globals/helper')

const bookingService = new BookingService()
const roomService = new RoomService()
const roomCatService = new RoomCatService()
const extraPriceService = new ExtraPriceService()
const depositService = new DepositService()
const guestService = new GuestService()
const transactionService = new TransactionService()
const goodsSalesService = new GoodsSalesService()

const moment = require('../../../public/scripts/moment.min.js')

class Dashboard {
  async main(req, res) {
    const { role } = req.session.user
    const upcomingCheckIn = await bookingService.getBookInfoByCheckIn(5)
    const upcomingCheckOut = await bookingService.getBookInfoByCheckOut(5)
    const numberOfRooms = await roomService.getRoomFreqs()
    const guestSleepIn = await bookingService.getGuestSleepIn()
    const dirtyRooms = await roomService.getRoomsDirty()

    res.render('index.ejs', {
      title: 'Dashboard',
      role,
      upcomingCheckIn,
      upcomingCheckOut,
      numberOfRooms,
      guestSleepIn,
      dirtyRooms
    })
  }

  login(req, res) {
    res.render('login.ejs', {
      layout: 'partials/auth-layout',
      title: 'Masuk Akun Anda'
    })
  }

  roomCategory(req, res) {
    const { role } = req.session.user
    res.render('room-cat.ejs', {
      title: 'Tambahkan Kategori Kamar',
      role
    })
  }

  async roomCategoryDetail(req, res) {
    const roomCatService = new RoomCatService()
    const { roomId } = req.params
    const { role } = req.session.user

    try {
      const data = await roomCatService.getRoomById(roomId)
      res.render('room-cat-detail.ejs', {
        title: 'Edit kategori',
        data,
        role
      })
    } catch (error) {
      res.redirect('/category')
    }
  }

  room(req, res) {
    const { role } = req.session.user

    res.render('room.ejs', {
      title: 'Tambahkan Kamar Baru',
      query: req.query,
      role
    })
  }

  async roomDetail(req, res) {
    const roomService = new RoomService()
    const { roomId } = req.params
    const { role } = req.session.user

    try {
      const data = await roomService.getRoomById(roomId)
      res.render('room-detail.ejs', {
        title: 'Edit Kamar',
        data,
        role
      })
    } catch (error) {
      res.redirect('/category')
    }
  }

  async booking(req, res) {
    const extraPriceService = new ExtraPriceService()
    const extraPrice = await extraPriceService.getExtraPrice()
    const { role } = req.session.user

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
      breakfast: prices.breakfast,
      role
    })
  }

  guestsPopup(req, res) {
    const { role } = req.session.user
    res.render('guest-popup.ejs', {
      layout: 'partials/auth-layout',
      title: 'Tambahkan Tamu Baru',
      nationalities,
      role
    })
  }

  guest(req, res) {
    const { role } = req.session.user

    res.render('guest.ejs', {
      title: 'Daftar Tamu',
      query: req.query,
      role,
      nationalities
    })
  }

  async guestDetail(req, res) {
    const { role } = req.session.user
    const { guestId } = req.params

    const guestDetail = await guestService.getGuestById(guestId)
    res.render('guest-detail.ejs', {
      title: 'Detail Tamu',
      query: req.query,
      role,
      nationalities,
      guestDetail
    })
  }

  checkIn(req, res) {
    const { role } = req.session.user
    res.render('check-in', {
      title: 'Daftar Check-In Yang Akan Datang',
      query: req.query,
      role
    })
  }

  async checkInDetail(req, res) {
    const extraPrice = await extraPriceService.getExtraPrice()
    const initialDeposit = await depositService.getDeposit()
    const { role } = req.session.user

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
      detail.roomNumber = number
      detail.bed = bed
      detail.smoking = smoking
      detail.roomCat = category

      if (detail.checkedIn) {
        throw new Error('Sudah check-in')
      }

      res.render('check-in-detail', {
        title: 'Atur Check-In tamu',
        detail,
        params: id,
        person: prices.person,
        bed: prices.bed,
        breakfast: prices.breakfast,
        deposit: initialDeposit,
        role
      })
    } catch (error) {
      res.redirect('/checkin')
    }
  }

  checkOut(req, res) {
    const { role } = req.session.user
    res.render('check-out', {
      title: 'Daftar Check-Out Yang Akan Datang',
      query: req.query,
      role
    })
  }

  async checkOutDetail(req, res) {
    const extraPrice = await extraPriceService.getExtraPrice()
    const initialDeposit = await depositService.getDeposit()
    const { role } = req.session.user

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
      const { category, detail: roomDetail } = await roomCatService.getRoomById(roomCat)

      detail.startDateReverse = setIDDatestyle(detail.startDate)
      detail.endDateReverse = setIDDatestyle(detail.endDate)
      detail.roomNumber = number
      detail.bed = bed
      detail.smoking = smoking
      detail.roomCat = category
      detail.roomDetail = roomDetail

      if (detail.checkedOut) {
        throw new Error('Sudah check-out')
      }

      res.render('check-out-detail', {
        title: 'Atur Check-Out tamu',
        detail,
        params: id,
        person: prices.person,
        bed: prices.bed,
        breakfast: prices.breakfast,
        deposit: initialDeposit,
        role,
        addSeparator
      })
    } catch (error) {
      res.redirect('/checkout')
    }
  }

  async extraPrice(req, res) {
    const { role } = req.session.user
    const extraPriceService = new ExtraPriceService()
    const extraPrice = await extraPriceService.getExtraPrice()
    res.render('extra-price.ejs', {
      title: 'Atur Harga Ekstra Kamar',
      extraPrice,
      role
    })
  }

  async deposit(req, res) {
    const { role } = req.session.user

    const currentDeposit = await depositService.getDeposit()
    res.render('deposit.ejs', {
      title: 'Atur Harga Deposit',
      currentDeposit,
      role
    })
  }

  async fines(req, res) {
    const { role } = req.session.user

    res.render('fines.ejs', {
      title: 'Atur Denda',
      role
    })
  }

  async goods(req, res) {
    const { role } = req.session.user

    res.render('goods.ejs', {
      title: 'Atur Barang Penjualan',
      role,
      query: req.query
    })
  }

  async goodsDetail(req, res) {
    const { role } = req.session.user

    res.render('goods-detail.ejs', {
      title: 'Atur Barang Penjualan',
      role,
      goodsId: req.params.id
    })
  }

  async goodsSales(req, res) {
    const { role } = req.session.user

    res.render('goods-sales.ejs', {
      title: 'Tambah Data Pembelian Barang',
      role
    })
  }

  transactions(req, res) {
    const { role } = req.session.user

    res.render('transactions.ejs', {
      title: 'Daftar Transaksi Hotel',
      query: req.query,
      role
    })
  }

  async transactionDetail(req, res) {
    const { role } = req.session.user
    const { id } = req.params

    try {
      const resTransaction = await transactionService.getTransactionById(id)
      const resSales = await goodsSalesService.getGoodsSalesByBooking(resTransaction.bookingId)
      let salesTotal = 0
      if (resSales.length) {
        salesTotal = resSales.reduce((a, b) => {
          return a + b.price * b.quantity
        }, 0)
      }

      const sales = {
        total: salesTotal,
        data: resSales
      }

      await res.render('transactions-detail.ejs', {
        title: 'Detail Transaksi',
        role,
        transaction: resTransaction,
        sales,
        addSeparator,
        calculateNights
      })
    } catch (error) {
      res.redirect('/transaction')
    }
  }

  async invoice(req, res) {
    const { role } = req.session.user
    const { id } = req.params

    try {
      const resTransaction = await transactionService.getTransactionById(id)
      const resSales = await goodsSalesService.getGoodsSalesByBooking(resTransaction.bookingId)
      let salesTotal = 0
      if (resSales.length) {
        salesTotal = resSales.reduce((a, b) => {
          return a + b.price * b.quantity
        }, 0)
      }
      const sales = {
        total: salesTotal,
        data: resSales
      }
      await res.render('invoice.ejs', {
        layout: 'partials/auth-layout',
        title: 'Bill Hotel',
        role,
        transaction: resTransaction,
        sales,
        addSeparator,
        calculateNights,
        moment
      })
    } catch (error) {
      res.redirect('/transaction')
    }
  }

  async invoiceHistoric(req, res) {
    const { role } = req.session.user
    const { id } = req.params

    try {
      const resTransaction = await transactionService.getTransactionById(id)
      const resSales = await goodsSalesService.getGoodsSalesByBooking(resTransaction.bookingId)
      let salesTotal = 0
      if (resSales.length) {
        salesTotal = resSales.reduce((a, b) => {
          return a + b.price * b.quantity
        }, 0)
      }

      const sales = {
        total: salesTotal,
        data: resSales
      }
      await res.render('invoice-historic.ejs', {
        layout: 'partials/auth-layout',
        title: 'Bill Hotel Historis',
        role,
        transaction: resTransaction,
        sales,
        addSeparator,
        calculateNights,
        moment
      })
    } catch (error) {
      res.redirect('/transaction')
    }
  }

  async transactionReport(req, res) {
    const { role } = req.session.user
    const { limit, start, end, search } = req.query

    try {
      const reports = await transactionService.transactionsReport(limit, search, start, end)
      let total = 0
      if (reports.length) {
        total = reports.reduce((a, b) => {
          return a + b.grandTotal
        }, 0)
      }
      res.render('transaction-report.ejs', {
        title: 'Laporan Transaksi',
        role,
        reports,
        addSeparator,
        total,
        query: req.query
      })
    } catch (error) {
      console.log(error)
      res.redirect('/transaction')
    }
  }
}

module.exports = Dashboard
