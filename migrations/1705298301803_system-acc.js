/* eslint-disable */

exports.up = (pgm) => {
  pgm.sql(`
      INSERT INTO accounts (id, username, name, password, role)
      VALUES ('system', 'system', 'System', 'systemmm', 'sudo')
      `)
}

exports.down = (pgm) => {}
