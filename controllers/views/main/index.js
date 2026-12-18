const autoBind = require('auto-bind')

const RoomCatService = require('../../../services/RoomCatService')
const RoomService = require('../../../services/RoomService')
const nationalities = require('../../../globals/nationalities')
const BookingService = require('../../../services/BookService')
const ExtraPriceService = require('../../../services/ExtraPriceService')
const DepositService = require('../../../services/DepositService')
const GuestService = require('../../../services/GuestService')
const TransactionService = require('../../../services/TransactionService')
const GoodsSalesService = require('../../../services/GoodsSalesService')
const AccountService = require('../../../services/AccountService.js')
const LogService = require('../../../services/LogService.js')
const HotelInfoService = require('../../../services/HotelInfoService.js')
const GoodsService = require('../../../services/GoodsService.js')
const SupplyService = require('../../../services/SupplyService.js')
const CancelledTransactionService = require('../../../services/CancelledBookingService.js')
const FinesService = require('../../../services/FinesService.js')
const LogisticBalanceService = require('../../../services/LogisticBalanceService.js')
const BalanceLogService = require('../../../services/BalanceLogService.js')
const RoomTransactionLogsService = require('../../../services/RoomTransactionLogsService.js')

const { addSeparator, calculateNights, isToday, capitalized } = require('../../../globals/helper')

const bookingService = new BookingService()
const roomService = new RoomService()
const roomCatService = new RoomCatService()
const extraPriceService = new ExtraPriceService()
const depositService = new DepositService()
const guestService = new GuestService()
const transactionService = new TransactionService()
const goodsSalesService = new GoodsSalesService()
const accountsService = new AccountService()
const logService = new LogService()
const hotelInfoService = new HotelInfoService()
const goodsService = new GoodsService()
const supplyService = new SupplyService()
const cancelledService = new CancelledTransactionService()
const finesService = new FinesService()
const logisticBalanceService = new LogisticBalanceService()
const balanceLogsService = new BalanceLogService()
const roomTransactionLogsService = new RoomTransactionLogsService()

const moment = require('../../../public/scripts/moment.min.js')
class Dashboard {
  constructor() {
    autoBind(this)
  }

  async main(req, res) {
    const simplifiedDate = (date) => {
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(
        2,
        '0'
      )}`
    }

    const todaysDate = new Date()
    const tommorowsDate = new Date()
    tommorowsDate.setDate(todaysDate.getDate() + 1)

    const todaysDateSimplified = simplifiedDate(todaysDate)

    const tommorowsDateSimplified = simplifiedDate(tommorowsDate)

    try {
      const { role, name: accName } = req.session.user
      const upcomingCheckIn = await bookingService.getBookInfoByCheckIn(5)
      const upcomingCheckOut = await bookingService.getBookInfoByCheckOut(5)
      const numberOfRooms = await roomService.getRoomFreqs()
      const guestSleepIn = await bookingService.getGuestSleepIn()
      const { total } = await roomService.getRoomsDirty()
      const bookingSource = await bookingService.getBookingBySource()
      const cancelledBookings = await cancelledService.getCancelled(
        '',
        20,
        todaysDateSimplified,
        tommorowsDateSimplified
      )

      const hotel = await this._getHotelInfo()
      if (role === 'logistic') {
        return res.redirect('/goods')
      }

      res.render('index.ejs', {
        title: 'Dashboard',
        role,
        accName,
        upcomingCheckIn,
        upcomingCheckOut,
        numberOfRooms,
        guestSleepIn,
        dirtyRooms: total,
        hotel,
        bookingSource,
        isToday,
        cancelledBookings: cancelledBookings.length,
        todaysDateSimplified,
        tommorowsDateSimplified
      })
    } catch (error) {
      res.status(500).json({
        status: 'fail',
        message: error.message
      })
    }
  }

  async login(req, res) {
    try {
      if (req.session.user) {
        return res.status(301).redirect('/')
      }
      const hotel = await this._getHotelInfo()

      res.render('login.ejs', {
        layout: 'partials/auth-layout',
        title: 'Masuk Akun Anda',
        hotel
      })
    } catch (error) {
      res.render('/')
    }
  }

  async roomCategory(req, res) {
    try {
      const { role, name: accName } = req.session.user
      const hotel = await this._getHotelInfo()

      res.render('room-cat.ejs', {
        title: 'Tambahkan Kategori Kamar',
        role,
        accName,
        hotel
      })
    } catch (error) {
      res.render('/')
    }
  }

  async roomCategoryDetail(req, res) {
    const roomCatService = new RoomCatService()
    const { roomId } = req.params
    const { role, name: accName } = req.session.user

    try {
      const hotel = await this._getHotelInfo()
      const data = await roomCatService.getRoomById(roomId)

      res.render('room-cat-detail.ejs', {
        title: 'Edit kategori',
        data,
        role,
        accName,
        hotel,
        addSeparator
      })
    } catch (error) {
      res.redirect('/category')
    }
  }

  async room(req, res) {
    const { role, name: accName } = req.session.user
    const { search, smoking, bed, limit, clean, category } = req.query

    try {
      const [{ rooms, total, hasMore }, catRes, hotel] = await Promise.all([
        roomService.getRooms(search, smoking, bed, clean, limit, 0, category),
        roomCatService.getCategories('', 100, 0),
        this._getHotelInfo()
      ])

      res.render('room.ejs', {
        title: 'Tambahkan Kamar Baru',
        query: req.query,
        role,
        accName,
        rooms,
        categories: catRes.categories || [],
        totalRooms: total,
        hasMore,
        addSeparator,
        hotel
      })
    } catch (error) {
      res.redirect('/')
    }
  }

  async roomDetail(req, res) {
    const roomService = new RoomService()
    const { roomId } = req.params
    const { role, name: accName } = req.session.user

    try {
      const data = await roomService.getRoomById(roomId)
      const hotel = await this._getHotelInfo()

      res.render('room-detail.ejs', {
        title: 'Edit Kamar',
        data,
        role,
        accName,
        hotel
      })
    } catch (error) {
      res.redirect('/room')
    }
  }

  async booking(req, res) {
    try {
      const extraPriceService = new ExtraPriceService()
      const extraPrice = await extraPriceService.getExtraPrice()
      const { role, name: accName } = req.session.user
      const hotel = await this._getHotelInfo()
      const OTAS = require('../../../globals/otas.js')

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
        role,
        accName,
        hotel,
        OTAS
      })
    } catch (error) {
      res.redirect('/')
    }
  }

  async guestsPopup(req, res) {
    try {
      const { role, name: accName } = req.session.user
      const hotel = await this._getHotelInfo()

      res.render('guest-popup.ejs', {
        layout: 'partials/auth-layout',
        title: 'Tambahkan Tamu Baru',
        nationalities,
        role,
        accName,
        hotel
      })
    } catch (error) {
      res.redirect('/')
    }
  }

  async guest(req, res) {
    try {
      const { role, name: accName } = req.session.user
      const { search = '', limit = 20 } = req.query
      const hotel = await this._getHotelInfo()
      const limitNum = Math.min(Math.max(Number(limit) || 20, 1), 100)
      const { guests, total: totalGuests, hasMore } = await guestService.getGuestsPaginated(search, limitNum, 0)

      res.render('guest.ejs', {
        title: 'Daftar Tamu',
        query: req.query,
        role,
        nationalities,
        accName,
        hotel,
        guests,
        totalGuests,
        hasMore
      })
    } catch (error) {
      res.redirect('/')
    }
  }

  async guestDetail(req, res) {
    try {
      const { role, name: accName } = req.session.user
      const hotel = await this._getHotelInfo()
      const { guestId } = req.params

      const [guestDetail, history] = await Promise.all([
        guestService.getGuestById(guestId),
        guestService.getGuestStayHistory(guestId, 15, 0)
      ])

      res.render('guest-detail.ejs', {
        title: `Detail Tamu - ${guestDetail.name}`,
        query: req.query,
        role,
        nationalities,
        guestDetail,
        stays: history.stays,
        totalStays: history.total,
        hasMore: history.hasMore,
        addSeparator,
        accName,
        hotel
      })
    } catch (error) {
      res.redirect('/guest')
    }
  }

  async guestStaysApi(req, res) {
    try {
      const { guestId } = req.params
      const { limit = 15, offset = 0 } = req.query
      const result = await guestService.getGuestStayHistory(guestId, limit, offset)
      res.status(200).json({ status: 'success', data: result })
    } catch (error) {
      res.status(400).json({ status: 'fail', message: error.message })
    }
  }

  async checkIn(req, res) {
    try {
      const { role, name: accName } = req.session.user
      const hotel = await this._getHotelInfo()

      res.render('check-in', {
        title: 'Daftar Reservasi',
        query: req.query,
        role,
        accName,
        hotel
      })
    } catch (error) {
      res.redirect('/')
    }
  }

  async sidebarCountsApi(req, res) {
    try {
      const counts = await bookingService.getSidebarCounts()
      return res.status(200).json({
        status: 'success',
        data: counts
      })
    } catch (error) {
      return res.status(400).json({
        status: 'fail',
        message: error.message
      })
    }
  }

  async globalSearchApi(req, res) {
    try {
      const { q = '' } = req.query
      const results = await bookingService.globalSearch(q)
      return res.status(200).json({
        status: 'success',
        data: results
      })
    } catch (error) {
      return res.status(400).json({
        status: 'fail',
        message: error.message
      })
    }
  }

  async checkInDetail(req, res) {
    const extraPrice = await extraPriceService.getExtraPrice()
    const initialDeposit = await depositService.getDeposit()
    const { role, name: accName } = req.session.user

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

      const hotel = await this._getHotelInfo()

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
        role,
        accName,
        addSeparator,
        hotel
      })
    } catch (error) {
      console.log(error)
      res.redirect('/checkin')
    }
  }

  async checkOut(req, res) {
    try {
      const { role, name: accName } = req.session.user
      const hotel = await this._getHotelInfo()

      res.render('check-out', {
        title: 'Tamu Sedang Menginap',
        query: req.query,
        role,
        accName,
        hotel
      })
    } catch (error) {
      res.redirect('/')
    }
  }

  async checkOutDetail(req, res) {
    const extraPrice = await extraPriceService.getExtraPrice()
    const initialDeposit = await depositService.getDeposit()
    const { role, name: accName } = req.session.user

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

      const hotel = await this._getHotelInfo()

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
        addSeparator,
        accName,
        hotel
      })
    } catch (error) {
      res.redirect('/checkout')
    }
  }

  async extraPrice(req, res) {
    try {
      const { role, name: accName } = req.session.user
      const hotel = await this._getHotelInfo()

      const extraPriceService = new ExtraPriceService()
      const extraPrice = await extraPriceService.getExtraPrice()
      res.render('extra-price.ejs', {
        title: 'Atur Harga Ekstra Kamar',
        extraPrice,
        role,
        accName,
        hotel
      })
    } catch (error) {
      res.redirect('/')
    }
  }

  async deposit(req, res) {
    try {
      const { role, name: accName } = req.session.user
      const hotel = await this._getHotelInfo()

      const currentDeposit = await depositService.getDeposit()
      res.render('deposit.ejs', {
        title: 'Atur Harga Deposit',
        currentDeposit,
        role,
        accName,
        hotel
      })
    } catch (error) {
      res.redirect('/')
    }
  }

  async fines(req, res) {
    const { role, name: accName } = req.session.user
    try {
      const hotel = await this._getHotelInfo()
      const fines = await finesService.getFines()

      res.render('fines.ejs', {
        title: 'Atur Denda',
        role,
        accName,
        hotel,
        fines,
        addSeparator
      })
    } catch (error) {
      res.redirect('/')
    }
  }

  async finesDetail(req, res) {
    const { role, name: accName } = req.session.user
    const { id } = req.params
    try {
      const hotel = await this._getHotelInfo()
      const fines = await finesService.getFineById(id)

      res.render('fines-detail.ejs', {
        title: 'Detail Denda',
        role,
        accName,
        fines,
        hotel,
        addSeparator
      })
    } catch (error) {
      res.redirect('/fine')
    }
  }

  async goods(req, res) {
    const { search, limit, stock } = req.query
    try {
      const { role, name: accName } = req.session.user
      const hotel = await this._getHotelInfo()
      const { goods, total, hasMore } = await goodsService.getGoodsPaginated(search, limit, 0, stock)
      const goodsFreq = await goodsService.getGoodsFreq()
      const goodsUnderStock = await goodsService.getGoodsUnderStock()

      res.render('goods.ejs', {
        title: 'Atur Barang Penjualan',
        role,
        query: req.query,
        accName,
        hotel,
        goods,
        totalGoods: total,
        hasMore,
        addSeparator,
        goodsFreq,
        goodsUnderStock
      })
    } catch (error) {
      res.redirect('/')
    }
  }

  async goodsPrint(req, res) {
    const { search, limit, stock } = req.query
    try {
      const { role, name: accName } = req.session.user
      const hotel = await this._getHotelInfo()
      const goods = await goodsService.getGoods(search, limit, stock)
      const goodsFreq = await goodsService.getGoodsFreq()
      const goodsUnderStock = await goodsService.getGoodsUnderStock()

      res.render('goods-print.ejs', {
        title: 'Cetak Daftar Barang',
        layout: 'partials/print-layout',
        role,
        query: req.query,
        accName,
        hotel,
        goods,
        addSeparator,
        goodsFreq,
        goodsUnderStock
      })
    } catch (error) {
      res.redirect('/')
    }
  }

  async goodsDetail(req, res) {
    try {
      const { role, name: accName } = req.session.user
      const { updatedBy, updatedAt } = await goodsService.getGoodsById(req.params.id)
      const hotel = await this._getHotelInfo()

      res.render('goods-detail.ejs', {
        title: 'Atur Barang Penjualan',
        role,
        goodsId: req.params.id,
        accName,
        hotel,
        updatedBy,
        updatedAt
      })
    } catch (error) {
      console.log(error)
      res.redirect('/')
    }
  }

  async goodsSales(req, res) {
    try {
      const { role, name: accName } = req.session.user
      const hotel = await this._getHotelInfo()

      res.render('goods-sales.ejs', {
        title: 'Tambah Data Pembelian Barang',
        role,
        accName,
        hotel
      })
    } catch (error) {
      res.redirect('/')
    }
  }

  async transactions(req, res) {
    try {
      const { role, name: accName } = req.session.user
      const hotel = await this._getHotelInfo()

      res.render('transactions.ejs', {
        title: 'Daftar Transaksi Hotel',
        query: req.query,
        role,
        accName,
        hotel
      })
    } catch (error) {
      res.redirect('/')
    }
  }

  async transactionDetail(req, res) {
    const { role, name: accName } = req.session.user
    const { id } = req.params

    try {
      const resTransaction = await transactionService.getTransactionById(id)

      const resSales = await goodsSalesService.getGoodsSalesByBooking(resTransaction.bookingId)
      const hotel = await this._getHotelInfo()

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
        calculateNights,
        accName,
        hotel
      })
    } catch (error) {
      res.redirect('/transaction')
    }
  }

  async invoice(req, res) {
    const { role, name: accName } = req.session.user

    const { id } = req.params

    try {
      const resTransaction = await transactionService.getTransactionById(id)
      const resSales = await goodsSalesService.getGoodsSalesByBooking(resTransaction.bookingId)
      const hotel = await this._getHotelInfo()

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
      res.render('invoice.ejs', {
        layout: 'partials/auth-layout',
        title: 'Bill Hotel',
        role,
        transaction: resTransaction,
        sales,
        addSeparator,
        calculateNights,
        moment,
        accName,
        hotel,
        capitalized
      })
    } catch (error) {
      res.redirect('/transaction')
    }
  }

  async invoiceHistoric(req, res) {
    const { role, name: accName } = req.session.user

    const { id } = req.params

    try {
      const resTransaction = await transactionService.getTransactionById(id)
      const resSales = await goodsSalesService.getGoodsSalesByBooking(resTransaction.bookingId)
      const hotel = await this._getHotelInfo()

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
      res.render('invoice-historic.ejs', {
        layout: 'partials/auth-layout',
        title: 'Bill Hotel Historis',
        role,
        transaction: resTransaction,
        sales,
        addSeparator,
        calculateNights,
        moment,
        accName,
        hotel,
        capitalized
      })
    } catch (error) {
      res.redirect('/transaction')
    }
  }

  async transactionAnalytics(req, res) {
    const { role, name: accName } = req.session.user
    const { year } = req.query

    try {
      const analytics = await transactionService.getAnalyticsSummary(year)
      const hotel = await this._getHotelInfo()

      res.render('transaction-analytics.ejs', {
        title: 'Analitik Transaksi',
        role,
        accName,
        analytics,
        addSeparator,
        hotel
      })
    } catch (error) {
      res.redirect('/report')
    }
  }

  async transactionReport(req, res) {
    const { role, name: accName } = req.session.user

    const { limit, start, end, search } = req.query

    try {
      const reports = await transactionService.transactionsReport(limit, search, start, end)
      const hotel = await this._getHotelInfo()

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
        query: req.query,
        accName,
        hotel
      })
    } catch (error) {
      res.redirect('/transaction')
    }
  }

  async transactionReportPrint(req, res) {
    const { role, name: accName } = req.session.user

    const { limit, start, end, search } = req.query

    try {
      const reports = await transactionService.transactionsReport(limit, search, start, end, 'ASC')
      const hotel = await this._getHotelInfo()

      let total = 0
      if (reports.length) {
        total = reports.reduce((a, b) => {
          return a + b.grandTotal
        }, 0)
      }
      res.render('transaction-report-print.ejs', {
        title: 'Laporan Transaksi',
        layout: 'partials/print-layout',
        role,
        reports,
        addSeparator,
        total,
        query: req.query,
        accName,
        hotel
      })
    } catch (error) {
      res.redirect('/transaction')
    }
  }

  async posReport(req, res) {
    const { role, name: accName } = req.session.user
    const { limit = 20, start, end, search = '' } = req.query

    try {
      const limitNum = Math.min(Math.max(Number(limit) || 20, 1), 100)
      const {
        reports,
        total: totalReports,
        totalQty,
        totalRevenue,
        hasMore
      } = await goodsSalesService.getGoodsSalesPaginated(search, limitNum, 0, start, end)
      const hotel = await this._getHotelInfo()

      res.render('pos-report.ejs', {
        title: 'Laporan POS',
        role,
        reports,
        totalReports,
        totalQty,
        totalRevenue,
        hasMore,
        addSeparator,
        query: req.query,
        accName,
        hotel
      })
    } catch (error) {
      res.redirect('/')
    }
  }

  async posReportApi(req, res) {
    try {
      const { search = '', limit = 20, offset = 0, start, end } = req.query
      const result = await goodsSalesService.getGoodsSalesPaginated(search, limit, offset, start, end)
      return res.status(200).json({
        status: 'success',
        data: result
      })
    } catch (error) {
      return res.status(400).json({
        status: 'fail',
        message: error.message
      })
    }
  }

  async posReportPrint(req, res) {
    const { role, name: accName } = req.session.user
    const { limit, start, search, end } = req.query

    try {
      const reports = await goodsSalesService.getGoodsSales(limit, search, start, end, 'DESC')
      const hotel = await this._getHotelInfo()

      const total = reports.reduce((a, b) => {
        return a + b.totalSales
      }, 0)

      res.render('pos-report-print.ejs', {
        title: 'Laporan POS',
        layout: 'partials/print-layout.ejs',
        role,
        reports,
        addSeparator,
        query: req.query,
        accName,
        hotel,
        total
      })
    } catch (error) {
      res.redirect('/')
    }
  }

  async accounts(req, res) {
    const { role, name: accName } = req.session.user
    const { search = '', limit = 20 } = req.query

    try {
      const limitNum = Math.min(Math.max(Number(limit) || 20, 1), 100)
      const { accounts, total: totalAccounts, hasMore } = await accountsService.getAccountsPaginated(
        search,
        limitNum,
        0
      )
      const hotel = await this._getHotelInfo()

      res.render('account.ejs', {
        title: 'Manajemen Akun',
        role,
        accName,
        accounts,
        totalAccounts,
        hasMore,
        query: req.query,
        hotel
      })
    } catch (error) {
      res.redirect('/')
    }
  }

  async accountsApi(req, res) {
    try {
      const { search = '', limit = 20, offset = 0 } = req.query
      const result = await accountsService.getAccountsPaginated(search, limit, offset)
      return res.status(200).json({
        status: 'success',
        data: result
      })
    } catch (error) {
      return res.status(400).json({
        status: 'fail',
        message: error.message
      })
    }
  }

  async accountDetail(req, res) {
    const { role, name: accName } = req.session.user
    const { id } = req.params
    try {
      const account = await accountsService.getAccountById(id)
      const hotel = await this._getHotelInfo()

      res.render('account-detail.ejs', {
        title: 'Ubah Akun',
        role,
        accName,
        account,
        id,
        hotel
      })
    } catch (error) {
      res.redirect('/account')
    }
  }

  async credential(req, res) {
    const { role, name: accName } = req.session.user

    try {
      const hotel = await this._getHotelInfo()

      res.render('credential.ejs', {
        title: 'Atur Kredensial',
        role,
        accName,
        hotel
      })
    } catch (error) {
      res.redirect('/')
    }
  }

  async resetCredential(req, res) {
    const { id: userId, username, role, name: accName } = req.session.user

    try {
      const hotel = await this._getHotelInfo()
      const accounts = role === 'sudo' ? await accountsService.getAccounts('') : []

      res.render('reset-credential.ejs', {
        title: 'Reset Password',
        userId,
        username,
        role,
        accName,
        accounts,
        query: req.query,
        hotel
      })
    } catch (error) {
      res.redirect('/')
    }
  }

  async logs(req, res) {
    const { search = '', admin = '', start, end, limit = 30 } = req.query
    const { role, name: accName } = req.session.user
    const { getSystemConfig } = require('../../../globals/system-config')

    try {
      const limitNum = Math.min(Math.max(Number(limit) || 30, 1), 100)
      const [{ logs, total: totalLogs, hasMore }, accounts, hotel] = await Promise.all([
        logService.getLogsPaginated(search, admin, start, end, limitNum, 0),
        accountsService.getAccounts(''),
        this._getHotelInfo()
      ])
      const systemConfig = getSystemConfig()

      res.render('logs.ejs', {
        title: 'Log Aktivitas',
        role,
        accName,
        logs,
        totalLogs,
        hasMore,
        accounts,
        systemConfig,
        query: req.query,
        hotel,
        moment
      })
    } catch (error) {
      res.redirect('/')
    }
  }

  async backup(req, res) {
    const { role, name: accName } = req.session.user
    const { getSystemConfig } = require('../../../globals/system-config')
    const { listBackups, BACKUP_DIR } = require('../../../globals/backuppg')

    try {
      const hotel = await this._getHotelInfo()
      const systemConfig = getSystemConfig()
      const backups = listBackups(BACKUP_DIR)

      res.render('backup.ejs', {
        title: 'Backup & Restore',
        role,
        accName,
        hotel,
        systemConfig,
        backups,
        isDev: (process.env.NODE_ENV || '').trim().toLowerCase() === 'dev',
        moment
      })
    } catch (error) {
      res.redirect('/')
    }
  }

  async roomAvailability(req, res) {
    const { role, name: accName } = req.session.user
    const { start, end } = req.query

    try {
      let rooms = []
      const roomsList = await bookingService.getBookInfoByDateAvailability(start, end)
      if (roomsList.length) {
        rooms = roomsList
      }
      const hotel = await this._getHotelInfo()

      res.render('room-availability.ejs', {
        title: 'Cek Ketersediaan Kamar',
        role,
        accName,
        rooms,
        hotel
      })
    } catch (error) {
      res.redirect('/')
    }
  }

  async printActiveRoom(req, res) {
    const { role, name: accName } = req.session.user

    try {
      const response = await bookingService.getBookInfoByCheckOut(100)
      const hotel = await this._getHotelInfo()

      res.render('print-active-guest.ejs', {
        title: 'Cetak Tamu Aktif',
        layout: 'partials/print-layout.ejs',
        role,
        accName,
        response,
        hotel
      })
    } catch (error) {
      res.redirect('/checkout')
    }
  }

  async printDirtyRoom(req, res) {
    const { role, name: accName } = req.session.user
    const { mode, search, smoking, bed, clean, category } = req.query

    try {
      let response = []
      let title = 'Daftar Kamar Kotor'

      if (mode === 'all') {
        response = (await roomService.getRooms('', '', '', '', 500, 0)).rooms
        title = 'Daftar Semua Kamar'
      } else if (mode === 'filtered') {
        response = (await roomService.getRooms(search, smoking, bed, clean, 500, 0, category)).rooms
        title = 'Daftar Kamar (Sesuai Filter)'
      } else {
        response = (await roomService.getRoomsDirty()).data
      }

      const hotel = await this._getHotelInfo()

      res.render('print-dirty-room.ejs', {
        title,
        layout: 'partials/print-layout.ejs',
        role,
        accName,
        response,
        hotel
      })
    } catch (error) {
      res.redirect('/room')
    }
  }

  async hotelInfo(req, res) {
    const { role, name: accName } = req.session.user

    try {
      const hotel = await this._getHotelInfo()

      res.render('hotel-info.ejs', {
        title: 'Informasi Dasar Hotel',
        role,
        accName,
        hotel
      })
    } catch (error) {
      res.redirect('/')
    }
  }

  async supplies(req, res) {
    const { search, limit, start, end } = req.query
    const { role, name: accName } = req.session.user

    try {
      const goods = await goodsService.getGoods('', 999999)
      const { supplies, total, hasMore } = await supplyService.getSuppliesPaginated(search, limit || 25, 0, start, end)
      const hotel = await this._getHotelInfo()

      res.render('supplies.ejs', {
        title: 'Kelola Barang Masuk',
        goods,
        supplies,
        totalSupplies: total,
        hasMore,
        role,
        accName,
        hotel,
        addSeparator,
        query: req.query,
        moment
      })
    } catch (error) {
      console.log(error)
      res.redirect('/')
    }
  }

  async suppliesPrint(req, res) {
    const { search, limit, start, end } = req.query
    const { role, name: accName } = req.session.user

    try {
      const goods = await goodsService.getGoods()
      const supplies = await supplyService.getSupplies(search, limit, start, end, 'ASC')
      const suppliesTotal = supplies.reduce((a, b) => {
        return a + b.price
      }, 0)
      const hotel = await this._getHotelInfo()

      res.render('print-supplies.ejs', {
        title: 'Kelola Barang Masuk',
        layout: 'partials/print-layout.ejs',
        goods,
        supplies,
        role,
        accName,
        hotel,
        addSeparator,
        query: req.query,
        moment,
        suppliesTotal
      })
    } catch (error) {
      console.log(error)
      res.redirect('/')
    }
  }

  async cancelReport(req, res) {
    const { role, name: accName } = req.session.user
    const { limit = 20, start, end, search = '' } = req.query

    try {
      const limitNum = Math.min(Math.max(Number(limit) || 20, 1), 100)
      const {
        cancels,
        total: totalCancels,
        totalPaid,
        totalDeposit,
        hasMore
      } = await cancelledService.getCancelledPaginated(search, limitNum, 0, start, end)

      const hotel = await this._getHotelInfo()

      res.render('cancelled-bookings.ejs', {
        title: 'Daftar Booking Batal',
        role,
        cancels,
        totalCancels,
        totalPaid,
        totalDeposit,
        hasMore,
        addSeparator,
        query: req.query,
        accName,
        hotel
      })
    } catch (error) {
      res.redirect('/')
    }
  }

  async cancelReportApi(req, res) {
    try {
      const { search = '', limit = 20, offset = 0, start, end } = req.query
      const result = await cancelledService.getCancelledPaginated(search, limit, offset, start, end)
      return res.status(200).json({
        status: 'success',
        data: result
      })
    } catch (error) {
      return res.status(400).json({
        status: 'fail',
        message: error.message
      })
    }
  }

  async cancelReportPrint(req, res) {
    const { role, name: accName } = req.session.user

    const { limit, start, end, search } = req.query

    try {
      const cancels = await cancelledService.getCancelled(search, limit, start, end, 'ASC')

      const hotel = await this._getHotelInfo()

      let total = 0
      if (cancels.length) {
        total = cancels.reduce((a, b) => {
          return a + b.paid
        }, 0)
      }
      res.render('cancelled-bookings-print.ejs', {
        title: 'Laporan Booking Batal',
        layout: 'partials/print-layout.ejs',
        role,
        cancels,
        addSeparator,
        total,
        query: req.query,
        accName,
        hotel
      })
    } catch (error) {
      res.redirect('/')
    }
  }

  async logisticBalance(req, res) {
    const { role, name: accName } = req.session.user
    const { search = '', limit = 20, start, end } = req.query

    try {
      const hotel = await this._getHotelInfo()
      const balance = await logisticBalanceService.getBalance()
      const limitNum = Math.min(Math.max(Number(limit) || 20, 1), 100)
      const { logs: balanceLogs, total: totalLogs, hasMore } = await balanceLogsService.getBalanceLogsPaginated(
        search,
        limitNum,
        0,
        start,
        end
      )

      res.render('logistic-balance.ejs', {
        title: 'Saldo Logistik',
        hotel,
        role,
        accName,
        balance,
        addSeparator,
        balanceLogs,
        totalLogs,
        hasMore,
        moment,
        query: req.query
      })
    } catch (error) {
      res.redirect('/')
    }
  }

  async logisticBalancePrint(req, res) {
    const { role, name: accName } = req.session.user
    const { search, limit, start, end } = req.query

    try {
      const hotel = await this._getHotelInfo()
      const balance = await logisticBalanceService.getBalance()
      const balanceLogs = await balanceLogsService.getBalanceLogs(search, limit, start, end, 'ASC')

      res.render('logistic-balance-print.ejs', {
        title: 'Cetak Riwayat Saldo',
        layout: 'partials/print-layout.ejs',
        hotel,
        role,
        accName,
        balance,
        addSeparator,
        balanceLogs,
        moment,
        query: req.query
      })
    } catch (error) {
      res.redirect('/')
    }
  }

  async roomTransactionLogs(req, res) {
    const { role, name: accName } = req.session.user
    const { search = '', limit = 30 } = req.query
    const now = new Date()
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
    const start = req.query.start || todayStr
    const end = req.query.end || todayStr

    try {
      const hotel = await this._getHotelInfo()
      const limitNum = Math.min(Math.max(Number(limit) || 30, 1), 100)
      const { logs, total: totalLogs, totalNet, totalIn, totalOut, hasMore } =
        await roomTransactionLogsService.getRoomTransactionLogsPaginated(search, start, end, limitNum, 0)

      return res.render('room-transaction-logs.ejs', {
        title: 'Arus Kas Penjualan Kamar',
        hotel,
        role,
        accName,
        addSeparator,
        moment,
        query: { ...req.query, start, end },
        logs,
        totalLogs,
        totalNet,
        totalIn,
        totalOut,
        hasMore
      })
    } catch (error) {
      return res.redirect('/report')
    }
  }

  async roomTransactionLogsApi(req, res) {
    try {
      const { search = '', start, end, limit = 30, offset = 0 } = req.query
      const result = await roomTransactionLogsService.getRoomTransactionLogsPaginated(search, start, end, limit, offset)
      return res.status(200).json({
        status: 'success',
        data: result
      })
    } catch (error) {
      return res.status(400).json({
        status: 'fail',
        message: error.message
      })
    }
  }

  async exportRoomTransactionLogsXlsx(req, res) {
    const ExcelJS = require('exceljs')
    const { search = '', start, end, limit = 5000 } = req.query

    try {
      const logs = await roomTransactionLogsService.getRoomTransactionsLogs(start, end, limit, search)
      const workbook = new ExcelJS.Workbook()
      workbook.creator = 'HMS'
      workbook.created = new Date()

      const sheet = workbook.addWorksheet('Arus Kas Kamar', {
        views: [{ state: 'frozen', ySplit: 4 }]
      })

      sheet.mergeCells('A1:G1')
      const titleCell = sheet.getCell('A1')
      titleCell.value = 'ARUS KAS PENJUALAN KAMAR'
      titleCell.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FF1E293B' } }
      titleCell.alignment = { vertical: 'middle', horizontal: 'left' }
      sheet.getRow(1).height = 24

      sheet.mergeCells('A2:G2')
      const periodText = start && end ? `${start} s/d ${end}` : 'Semua Periode'
      const searchText = search ? ` | Pencarian: "${search}"` : ''
      const metaCell = sheet.getCell('A2')
      metaCell.value = `Periode: ${periodText}${searchText} | Jumlah: ${logs.length} entri`
      metaCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF64748B' } }
      sheet.getRow(2).height = 18

      const headers = ['No', 'Booking ID', 'Pemesan', 'Kamar', 'Jenis', 'Nominal (Rp)', 'Tanggal & Waktu']
      const headerRow = sheet.getRow(4)
      headerRow.values = headers
      headerRow.height = 24
      headerRow.eachCell((cell) => {
        cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } }
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2563EB' } }
        cell.alignment = { vertical: 'middle', horizontal: 'center' }
        cell.border = {
          top: { style: 'thin', color: { argb: 'FF1D4ED8' } },
          bottom: { style: 'thin', color: { argb: 'FF1D4ED8' } },
          left: { style: 'thin', color: { argb: 'FF1D4ED8' } },
          right: { style: 'thin', color: { argb: 'FF1D4ED8' } }
        }
      })

      let totalNet = 0
      const startDataRow = 5

      logs.forEach((item, idx) => {
        const paid = Number(item.paid || 0)
        const isReversal = paid < 0
        totalNet += paid

        const d = item.date ? new Date(item.date) : null
        const pad = (n) => String(n).padStart(2, '0')
        const dateStr =
          d && !isNaN(d.getTime())
            ? `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
            : '-'

        const row = sheet.getRow(startDataRow + idx)
        row.values = [
          idx + 1,
          item.booking || '-',
          item.bookedBy || '-',
          item.roomNumber ? `#${item.roomNumber}` : '-',
          isReversal ? 'Pembalik' : 'Masuk',
          paid,
          dateStr
        ]
        row.height = 20

        row.eachCell((cell, colNumber) => {
          cell.font = {
            name: 'Calibri',
            size: 10,
            color: { argb: colNumber === 6 ? (isReversal ? 'FFDC2626' : 'FF059669') : 'FF1E293B' }
          }
          if (idx % 2 === 1) {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } }
          }
          cell.border = {
            top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
          }
          if (colNumber === 1 || colNumber === 4 || colNumber === 5) {
            cell.alignment = { vertical: 'middle', horizontal: 'center' }
          } else if (colNumber === 6) {
            cell.alignment = { vertical: 'middle', horizontal: 'right' }
            cell.numFmt = '#,##0;-#,##0;0'
          } else {
            cell.alignment = { vertical: 'middle', horizontal: 'left' }
          }
        })
      })

      const totalRowIdx = startDataRow + logs.length
      const totalRow = sheet.getRow(totalRowIdx)
      const endDataRow = logs.length > 0 ? totalRowIdx - 1 : startDataRow
      totalRow.getCell(1).value = 'TOTAL NETTO'
      sheet.mergeCells(`A${totalRowIdx}:E${totalRowIdx}`)
      totalRow.getCell(6).value =
        logs.length > 0 ? { formula: `SUM(F${startDataRow}:F${endDataRow})`, result: totalNet } : 0
      totalRow.getCell(7).value = ''
      totalRow.height = 22

      for (let c = 1; c <= 7; c++) {
        const cell = totalRow.getCell(c)
        cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } }
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFF6FF' } }
        cell.border = {
          top: { style: 'medium', color: { argb: 'FF93C5FD' } },
          bottom: { style: 'double', color: { argb: 'FF2563EB' } },
          left: { style: 'thin', color: { argb: 'FFBFDBFE' } },
          right: { style: 'thin', color: { argb: 'FFBFDBFE' } }
        }
        if (c === 6) {
          cell.alignment = { vertical: 'middle', horizontal: 'right' }
          cell.numFmt = '#,##0;-#,##0;0'
        } else {
          cell.alignment = { vertical: 'middle', horizontal: 'right' }
        }
      }

      const colWidths = [6, 44, 24, 12, 14, 20, 20]
      colWidths.forEach((w, i) => {
        sheet.getColumn(i + 1).width = w
      })

      const fileDate = start && end ? `${start}_${end}` : new Date().toISOString().slice(0, 10)
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      res.setHeader('Content-Disposition', `attachment; filename="arus-kas-kamar-${fileDate}.xlsx"`)

      await workbook.xlsx.write(res)
      return res.end()
    } catch (error) {
      return res.status(500).json({
        status: 'fail',
        message: error.message
      })
    }
  }

  async roomTransactionLogsPrint(req, res) {
    const { role, name: accName } = req.session.user
    const { search = '', start, end, limit = 500 } = req.query
    const hotel = await this._getHotelInfo()

    const roomTransactionLogs = await roomTransactionLogsService.getRoomTransactionsLogs(start, end, limit, search)
    let total = 0
    if (roomTransactionLogs.length) {
      total = roomTransactionLogs.reduce((a, b) => {
        return a + b.paid
      }, 0)
    }
    try {
      return res.render('room-transaction-logs-print.ejs', {
        title: 'Logs Transaksi Kamar',
        layout: 'partials/print-layout.ejs',
        hotel,
        role,
        accName,
        addSeparator,
        query: req.query,
        roomTransactionLogs,
        total
      })
    } catch (error) {
      return res.redirect('/report/logs')
    }
  }

  async extendsRoom(req, res) {
    const { role, name: accName } = req.session.user
    const { id } = req.params
    const hotel = await this._getHotelInfo()
    try {
      const detail = await bookingService.getBookInfoById(id)
      const { category } = await roomService.getRoomById(detail.room)
      const { price } = await roomCatService.getRoomById(category)
      const initialNight = calculateNights(detail.startDate, detail.endDate)
      const { number } = await roomService.getRoomById(detail.room)

      detail.roomNumber = number

      return res.render('extends-room.ejs', {
        title: 'Atur Durasi Menginap Tamu',
        hotel,
        role,
        accName,
        addSeparator,
        detail,
        price,
        initialNight
      })
    } catch (error) {
      console.log(error)
      return res.redirect('/')
    }
  }

  async _getHotelInfo() {
    const hotel = await hotelInfoService.getHotelInfo()
    return hotel
  }
}

module.exports = Dashboard
