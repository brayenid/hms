const autoBind = require('auto-bind')
const AccountService = require('../../services/AccountService')

class AuthMiddleware {
  constructor(role) {
    this.service = new AccountService()
    this.role = role

    autoBind(this)
  }

  async validateSession(req, res, next) {
    const { user } = req.session
    if (!user) {
      return res.status(401).json({
        status: 'fail',
        message: 'Anda tidak terautentikasi'
      })
    }

    next()
  }

  async validate(req, res, next) {
    const { user } = req.session
    if (!user) {
      return res.status(401).json({
        status: 'fail',
        message: 'Anda tidak terautentikasi'
      })
    }

    if (user.role !== this.role && user.role !== 'sudo') {
      return res.status(403).json({
        status: 'fail',
        message: 'Anda tidak berhak mengakses layanan ini'
      })
    }

    try {
      await this.service.getAccountById(user.id)

      next()
    } catch (error) {
      return res.status(400).json({
        status: 'fail',
        message: `Auth validation : ${error.message}`
      })
    }
  }
}

module.exports = AuthMiddleware
