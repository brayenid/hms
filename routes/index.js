const express = require('express')
const router = express.Router()

const SudoController = require('../controllers/sudo')
const AuthenticationController = require('../controllers/authentication')
const AuthMiddleware = require('../middlewares/Auth')
const AdminController = require('../controllers/admins')
const RoomCatController = require('../controllers/category')
const RoomController = require('../controllers/rooms')
const GuestController = require('../controllers/guests')

const { validateAdminBody, validatePatchBody } = require('../middlewares/Validator/Account')
const { validateRoomCatBody } = require('../middlewares/Validator/RoomCat')
const { validateRoomBody, validateRoomGet } = require('../middlewares/Validator/Rooms')
const BookingController = require('../controllers/bookings')
const { validateBookingBody } = require('../middlewares/Validator/Bookings')
const Dashboard = require('../controllers/views/main')
const ExtraPriceController = require('../controllers/extra-price')
const DepositController = require('../controllers/deposit')

// CONTROLLERS
const sudoController = new SudoController()
const authenticationController = new AuthenticationController()
const adminController = new AdminController()
const roomCatController = new RoomCatController()
const roomController = new RoomController()
const guestController = new GuestController()
const bookingController = new BookingController()
const extraPriceController = new ExtraPriceController()
const depositController = new DepositController()

// MIDDLEWARES
const authMiddleware = new AuthMiddleware()
const authMiddlewareSudo = new AuthMiddleware('sudo')
const authMiddlewareSudoView = new AuthMiddleware('sudo', 'view')
const authMiddlewareFD = new AuthMiddleware('frontdesk')
const authMiddlewareFDView = new AuthMiddleware('frontdesk', 'view')

// VIEWS
const dashboard = new Dashboard()

// ACCOUNTS
router.get('/api/sudo/create', sudoController.addAccount)
router.patch('/api/sudo/credential', authMiddlewareSudo.validate, validatePatchBody, sudoController.patchPassword)
router.post('/api/sudo/admin', authMiddlewareSudo.validate, validateAdminBody, sudoController.addAdmin)
router.delete('/api/sudo/admin/:id', authMiddlewareSudo.validate, sudoController.removeAdmin)

router.post('/api/auth', authenticationController.addSession)
router.delete('/api/auth', authenticationController.removeSession)

router.patch('/api/admin/credential', authMiddleware.validateSession, validatePatchBody, adminController.patchPassword)

// ROOMS CATEGORY
router.post('/api/rooms/category', authMiddlewareFD.validate, validateRoomCatBody, roomCatController.addRoomCategory)
router.put(
  '/api/rooms/category/:catId',
  authMiddlewareFD.validate,
  validateRoomCatBody,
  roomCatController.putRoomCategory
)
router.delete('/api/rooms/category/:catId', authMiddlewareFD.validate, roomCatController.removeRoomCategory)
router.get('/api/rooms/category', authMiddlewareFD.validate, roomCatController.getCategories)
router.get('/api/rooms/category/:catId', authMiddlewareFD.validate, roomCatController.getCategoryById)

// ROOMS
router.post('/api/rooms', authMiddlewareFD.validate, validateRoomBody, roomController.addRoom)
router.put('/api/rooms/:roomId', authMiddlewareFD.validate, validateRoomBody, roomController.putRoom)
router.delete('/api/rooms/:roomId', authMiddlewareFD.validate, roomController.removeRoom)
router.get('/api/rooms', authMiddlewareFD.validate, validateRoomGet, roomController.getRooms)
router.get('/api/rooms/:roomId', authMiddlewareFD.validate, roomController.getRoomById)

// GUESTS
router.post('/api/guests', authMiddlewareFD.validate, guestController.addGuest)
router.get('/api/guests', authMiddlewareFD.validate, guestController.getGuests)
router.delete('/api/guests/:guestId', authMiddlewareFD.validate, guestController.removeGuest)

// BOOKINGS
router.post('/api/bookings', authMiddlewareFD.validate, validateBookingBody, bookingController.addBooking)
router.get('/api/bookings/detail/:bookId', authMiddlewareFD.validate, bookingController.getBookingById)
router.patch('/api/bookings/:bookId', authMiddlewareFD.validate, bookingController.patchBooking)
router.delete('/api/bookings/:bookId', authMiddlewareFD.validate, bookingController.removeBooking)
router.get('/api/bookings/validate', authMiddlewareFD.validate, bookingController.getBookingInfo)
router.get('/api/bookings/rooms/:roomId', authMiddlewareFD.validate, bookingController.getBookingInfoByRoom)
router.get('/api/bookings/date', authMiddlewareFD.validate, bookingController.getBookingInfoByDate)
router.get('/api/bookings/checkin', authMiddlewareFD.validate, bookingController.getBookInfoByCheckIn)

// EXTRA PRICE
router.put('/api/extraprice', authMiddlewareSudo.validate, extraPriceController.putExtraPrice)
router.get('/api/extraprice', authMiddlewareSudo.validate, extraPriceController.getExtraPrice)

// DEPOSIT
router.put('/api/deposit', authMiddlewareSudoView.validate, depositController.putDeposit)

// VIEWS
router.get('/', authMiddlewareFDView.validate, dashboard.main)
router.get('/login', dashboard.login)
router.get('/category', authMiddlewareFDView.validate, dashboard.roomCategory)
router.get('/category/:roomId', authMiddlewareFDView.validate, dashboard.roomCategoryDetail)

router.get('/room', authMiddlewareFDView.validate, dashboard.room)
router.get('/room/:roomId', authMiddlewareFDView.validate, dashboard.roomDetail)

router.get('/booking', authMiddlewareFDView.validate, dashboard.booking)

router.get('/popup/guest', authMiddlewareFDView.validate, dashboard.guestsPopup)

router.get('/checkin', authMiddlewareFDView.validate, dashboard.checkIn)
router.get('/checkin/:id', authMiddlewareFDView.validate, dashboard.checkInDetail)

router.get('/extraprice', authMiddlewareSudoView.validate, dashboard.extraPrice)

router.get('/deposit', authMiddlewareSudoView.validate, dashboard.deposit)

module.exports = router
