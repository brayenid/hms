const validateBookingBody = (req, res, next) => {
  const { startDate, endDate, guest, room, deposit } = req.body

  try {
    if (!startDate) {
      throw new Error('Tanggal mulai tidak boleh kosong')
    }
    if (!endDate) {
      throw new Error('Tanggal akhir tidak boleh kosong')
    }
    if (startDate > endDate) {
      throw new Error('Tanggal check-in tidak boleh lebih besar dari tanggal checkout dan sebaliknya')
    }
    if (!guest) {
      throw new Error('Tamu tidak boleh kosong')
    }
    if (!room) {
      throw new Error('Kamar tidak boleh kosong')
    }
    if (!deposit) {
      throw new Error('Deposit tidak boleh kosong, jika belum ada deposit masukan 0')
    }

    next()
  } catch (error) {
    return res.status(400).json({
      status: 'fail',
      message: error.message
    })
  }
}

module.exports = {
  validateBookingBody
}
