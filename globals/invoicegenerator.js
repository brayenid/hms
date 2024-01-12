const invoiceNumberGenerator = (input) => {
  // Pisahkan bagian huruf dan angka dari string
  const matches = input.match(/([a-zA-Z-]+)(\d*)/)
  const prefix = matches[1]
  let numberPart = matches[2] || '0'

  // Ubah angka menjadi bilangan bulat
  let number = parseInt(numberPart, 10)

  // Increment angka
  number++

  // Ubah kembali ke string dan tambahkan nol di depan jika perlu
  numberPart = number.toString().padStart(numberPart.length, '0')

  // Gabungkan kembali huruf dan angka
  const result = `${prefix}${numberPart}`

  return result
}

module.exports = {
  invoiceNumberGenerator
}
