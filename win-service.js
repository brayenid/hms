const path = require('path')
const Service = require('node-windows').Service

// Daftarkan HMS sebagai Windows Service (id service: "hms.exe").
// Dijalankan oleh HMS-Control-Center.exe, atau manual: node win-service.js [PORT]
const servicePort = String(process.argv[2] || process.env.PORT || '3000').trim()

const svc = new Service({
  name: 'HMS',
  description: 'HMS server.',
  script: path.join(__dirname, 'index.js'),
  workingDirectory: __dirname,
  nodeOptions: ['--harmony', '--max_old_space_size=4096'],
  env: [
    {
      name: 'PORT',
      value: servicePort
    }
  ]
})

const finish = (code) => setTimeout(() => process.exit(code), 500)

svc.on('install', () => {
  console.log('Service HMS terpasang, menjalankan service...')
  svc.start()
})
svc.on('alreadyinstalled', () => {
  console.log('Service HMS sudah terpasang sebelumnya.')
  finish(0)
})
svc.on('invalidinstallation', () => {
  console.error('Instalasi service tidak valid.')
  finish(1)
})
svc.on('start', () => {
  console.log('Service HMS berjalan.')
  finish(0)
})
svc.on('error', (err) => {
  console.error('Error:', err && err.message ? err.message : err)
  finish(1)
})

// Pengaman: jangan menggantung selamanya
setTimeout(() => {
  console.error('Timeout menunggu proses instalasi service.')
  process.exit(1)
}, 90 * 1000)

svc.install()
