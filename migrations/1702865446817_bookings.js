/* eslint-disable camelcase */

exports.up = (pgm) => {
  pgm.createTable('bookings', {
    id: {
      type: 'VARCHAR(40)',
      primaryKey: true
    },
    guest: {
      type: 'VARCHAR(32)',
      default: '0'
    },
    booked_by: {
      type: 'TEXT',
      notNull: true
    },
    room: {
      type: 'VARCHAR(32)',
      notNull: true,
      references: '"rooms"',
      onDelete: 'cascade'
    },
    start_date: {
      type: 'TEXT',
      notNull: true
    },
    end_date: {
      type: 'TEXT',
      notNull: true
    },
    deposit: {
      type: 'INTEGER',
      notNull: true
    },
    checked_in: {
      type: 'BOOLEAN',
      default: false
    },
    checked_out: {
      type: 'BOOLEAN',
      default: false
    },
    paid: {
      type: 'INTEGER',
      default: 0
    },
    created_by: {
      type: 'VARCHAR(32)',
      notNull: true,
      references: '"accounts"',
      onDelete: 'cascade'
    },
    updated_by: {
      type: 'VARCHAR(32)',
      notNull: true,
      references: '"accounts"',
      onDelete: 'cascade'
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
  pgm.dropTable('bookings')
}
