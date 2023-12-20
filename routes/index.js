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

// CONTROLLERS
const sudoController = new SudoController()
const authenticationController = new AuthenticationController()
const adminController = new AdminController()
const roomCatController = new RoomCatController()
const roomController = new RoomController()
const guestController = new GuestController()
const bookingController = new BookingController()

// MIDDLEWARES
const authMiddleware = new AuthMiddleware()
const authMiddlewareSudo = new AuthMiddleware('sudo')
const authMiddlewareFD = new AuthMiddleware('frontdesk')

// ACCOUNTS
router.get('/sudo/create', sudoController.addAccount)
router.patch('/sudo/credential', authMiddlewareSudo.validate, validatePatchBody, sudoController.patchPassword)
router.post('/sudo/admin', authMiddlewareSudo.validate, validateAdminBody, sudoController.addAdmin)
router.delete('/sudo/admin/:id', authMiddlewareSudo.validate, sudoController.removeAdmin)

router.post('/auth', authenticationController.addSession)
router.delete('/auth', authenticationController.removeSession)

router.patch('/admin/credential', authMiddleware.validateSession, validatePatchBody, adminController.patchPassword)

// ROOMS CATEGORY
router.post('/rooms/category', authMiddlewareFD.validate, validateRoomCatBody, roomCatController.addRoomCategory)
router.put('/rooms/category/:catId', authMiddlewareFD.validate, validateRoomCatBody, roomCatController.putRoomCategory)
router.delete('/rooms/category/:catId', authMiddlewareFD.validate, roomCatController.removeRoomCategory)
router.get('/rooms/category', authMiddlewareFD.validate, roomCatController.getCategories)
router.get('/rooms/category/:catId', authMiddlewareFD.validate, roomCatController.getCategoryById)

// ROOMS
router.post('/rooms', authMiddlewareFD.validate, validateRoomBody, roomController.addRoom)
router.put('/rooms/:roomId', authMiddlewareFD.validate, validateRoomBody, roomController.putRoom)
router.delete('/rooms/:roomId', authMiddlewareFD.validate, roomController.removeRoom)
router.get('/rooms', authMiddlewareFD.validate, validateRoomGet, roomController.getRooms)
router.get('/rooms/:roomId', authMiddlewareFD.validate, roomController.getRoomById)

// GUESTS
router.post('/guests', authMiddlewareFD.validate, guestController.addGuest)
router.get('/guests', authMiddlewareFD.validate, guestController.getGuests)
router.delete('/guests/:guestId', authMiddlewareFD.validate, guestController.removeGuest)

// BOOKINGS
router.post('/bookings', authMiddlewareFD.validate, validateBookingBody, bookingController.addBooking)
router.patch('/bookings/:bookId', authMiddlewareFD.validate, bookingController.patchBooking)
router.delete('/bookings/:bookId', authMiddlewareFD.validate, bookingController.removeBooking)
router.get('/bookings/validate', authMiddlewareFD.validate, bookingController.getBookingInfo)
router.get('/bookings/rooms/:roomId', authMiddlewareFD.validate, bookingController.getBookingInfoByRoom)
router.get('/bookings/date', authMiddlewareFD.validate, bookingController.getBookingInfoByDate)

module.exports = router
