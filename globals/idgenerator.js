const { customAlphabet } = require('nanoid')

const generateId = (length = 12) => {
  try {
    const nanoid = customAlphabet('1234567890', length)

    return nanoid()
  } catch (error) {
    throw new Error(`Id Generator : ${error.message}`)
  }
}

module.exports = generateId
