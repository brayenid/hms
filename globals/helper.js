const addSeparator = (number) => {
  const numString = number.toString()
  const parts = numString.split('.')
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const formattedNumber = parts.join('.')

  return formattedNumber
}

const calculateNights = (start, end) => {
  return Math.ceil((new Date(end) - new Date(start)) / (1000 * 60 * 60 * 24))
}

const isToday = (date) => {
  const today = new Date()
  const targetDate = new Date(date)
  if (
    today.getFullYear() === targetDate.getFullYear() &&
    today.getMonth() === targetDate.getMonth() &&
    today.getDate() === targetDate.getDate()
  ) {
    return true
  } else {
    return false
  }
}

module.exports = {
  addSeparator,
  calculateNights,
  isToday
}
