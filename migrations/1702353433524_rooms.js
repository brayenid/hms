/* eslint-disable */
const bed_enums = 'bed_enums'

exports.up = (pgm) => {
  const bedsType = ['double', 'twin']

  pgm.createType(bed_enums, bedsType)

  pgm.createTable('rooms', {
    id: {
      type: 'VARCHAR(32)',
      primaryKey: true
    },
    number: {
      type: 'INTEGER',
      notNull: true,
      unique: true
    },
    category: {
      type: 'VARCHAR(32)',
      notNull: true,
      references: '"rooms_cat"',
      onDelete: 'cascade'
    },
    smoking: {
      type: 'BOOLEAN',
      notNull: true
    },
    bed: {
      type: bed_enums,
      notNull: true
    },
    cleaned: {
      type: 'BOOLEAN',
      default: true
    },
    available: {
      type: 'BOOLEAN',
      default: true
    },
    created_by: {
      type: 'VARCHAR(32)',
      references: '"accounts"',
      onDelete: 'cascade',
      notNull: true
    },
    updated_by: {
      type: 'VARCHAR(32)',
      references: '"accounts"',
      onDelete: 'cascade',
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
  pgm.dropTable('rooms')
  pgm.dropType(bed_enums)
}
