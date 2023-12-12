const express = require('express')
const router = express.Router()

const SudoController = require('../controllers/sudo')
const AuthenticationController = require('../controllers/authentication')
const AuthMiddleware = require('../middlewares/Auth')
const AdminController = require('../controllers/admins')
const RoomCatController = require('../controllers/category')
const RoomController = require('../controllers/rooms')

const { validateAdminBody, validatePatchBody } = require('../middlewares/Validator/Account')
const { validateRoomCatBody } = require('../middlewares/Validator/RoomCat')

// CONTROLLERS
const sudoController = new SudoController()
const authenticationController = new AuthenticationController()
const adminController = new AdminController()
const roomCatController = new RoomCatController()
const roomController = new RoomController()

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
router.post('/rooms', authMiddlewareFD.validate, roomController.addRoom)

module.exports = router
