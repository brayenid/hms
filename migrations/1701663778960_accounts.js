/* eslint-disable */

const roles_enum = 'role_enum'

exports.up = (pgm) => {
  const roles = ['sudo', 'frontdesk', 'laundry', 'cleaning', 'resto']

  pgm.createType(roles_enum, roles)

  pgm.createTable('accounts', {
    id: {
      type: 'VARCHAR(32)',
      primaryKey: true
    },
    username: {
      type: 'TEXT',
      notNull: true,
      unique: true
    },
    name: {
      type: 'TEXT',
      notNull: true
    },
    password: {
      type: 'TEXT',
      notNull: true
    },
    role: {
      type: roles_enum,
      notNull: true
    },
    created_at: {
      type: 'TIMESTAMPTZ',
      notNull: true,
      default: pgm.func('current_timestamp')
    },
    updated_at: {
      type: 'TIMESTAMPTZ',
      notNull: true,
      default: pgm.func('current_timestamp')
    }
  })
}

exports.down = (pgm) => {
  pgm.dropTable('accounts')
  pgm.dropType(roles_enum)
}
