const validateBookingDate = (req, res, next) => {
  const { startDate, endDate } = req.body

  try {
    if (startDate > endDate) {
      throw new Error('Tanggal check-in tidak boleh lebih besar dari tanggal checkout dan sebaliknya')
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
  validateBookingDate
}
