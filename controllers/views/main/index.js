const RoomCatService = require('../../../services/RoomCatService')
const RoomService = require('../../../services/RoomService')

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

  booking(req, res) {
    res.render('booking.ejs', {
      title: 'Tambahkan Data Booking Baru'
    })
  }
}

module.exports = Dashboard
