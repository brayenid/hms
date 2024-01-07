async getTotalExtraByBooking(id) {
    const initExtra = (await this._pool.query('SELECT * FROM extra_price')).rows

    const prices = {
      person: 0,
      bed: 0,
      breakfast: 0
    }

    /* eslint-disable no-prototype-builtins */
    initExtra.forEach((data) => {
      const { extra, price } = data
      if (prices.hasOwnProperty(extra)) {
        prices[extra] = price
      }
    })

    const queryBooking = {
      text: `
      SELECT extra_person AS "extraPerson", extra_bed AS "extraBed", extra_breakfast AS "extraBreakfast", extra_decor AS "extraDecor"
      FROM bookings
      WHERE id = $1
      `,
      values: [id]
    }

    const responseBooking = (await this._pool.query(queryBooking)).rows[0]

    const extraPerson = prices.person * responseBooking.extraPerson
    const extrabed = prices.bed * responseBooking.extraBed
    const extraBreakfast = prices.breakfast * responseBooking.extraBreakfast
    const extraDecor = responseBooking.extraDecor

    const total = extraPerson + extrabed + extraBreakfast + extraDecor

    return total
  }





  //

  async getBookingExtraTotal(req, res) {
    const { bookingId } = req.params
    try {
      const response = await this.service.getTotalExtraByBooking(bookingId)
      console.log(response)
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
}