const path = require('path')
const Service = require('node-windows').Service

// Hapus Windows Service HMS.
// Dijalankan oleh HMS-Service-Manager.exe, atau manual: node win-service-un.js (PowerShell Administrator)
const svc = new Service({
  name: 'HMS',
  description: 'HMS server.',
  script: path.join(__dirname, 'index.js'),
  workingDirectory: __dirname
})

const finish = (code) => setTimeout(() => process.exit(code), 500)

svc.on('uninstall', () => {
  console.log('Service HMS berhasil dihapus.')
  finish(0)
})
svc.on('alreadyuninstalled', () => {
  console.log('Service HMS memang belum terpasang.')
  finish(0)
})
svc.on('error', (err) => {
  console.error('Error:', err && err.message ? err.message : err)
  finish(1)
})

setTimeout(() => {
  console.error('Timeout menunggu proses penghapusan service.')
  process.exit(1)
}, 90 * 1000)

svc.uninstall()
