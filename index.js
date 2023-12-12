const express = require('express')
const session = require('express-session')
const config = require('./globals/config')
const router = require('./routes')
const app = express()
const { Pool } = require('pg')
const PgSession = require('connect-pg-simple')(session)

const pgPool = new Pool()

app.use(
  session({
    secret: config.session.key,
    name: config.session.name,
    saveUninitialized: false,
    resave: false,
    cookie: {
      maxAge: 24 * 60 * 60 * 1000 // 24 hrs
    },
    store: new PgSession({
      pool: pgPool,
      tableName: 'sessions'
    })
  })
)
app.use(express.json())

app.use('/', router)

app.listen(config.port, () => {
  console.log(`server is running on http://${config.host}/${config.port}`)
})
