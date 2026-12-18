const autoBind = require('auto-bind')
const ExcelJS = require('exceljs')
const TransactionService = require('../../services/TransactionService')

class TransactionController {
  constructor() {
    this.service = new TransactionService()

    autoBind(this)
  }

  async getTransactions(req, res) {
    const { limit, offset, search, start, end } = req.query

    try {
      const response =
        offset !== undefined
          ? await this.service.getTransactionsPaginated(limit, offset, search, start, end)
          : await this.service.getTransactions(limit, search, start, end)

      return res.status(200).json({
        status: 'success',
        data: response
      })
    } catch (error) {
      return res.status(400).json({
        status: 'fail',
        message: error.message
      })
    }
  }

  async getTransactionById(req, res) {
    const { transactionId } = req.params

    try {
      const response = await this.service.getTransactionById(transactionId)

      return res.status(200).json({
        status: 'success',
        data: response
      })
    } catch (error) {
      return res.status(400).json({
        status: 'fail',
        message: error.message
      })
    }
  }

  async getTransactionsFreq(req, res) {
    const { limit } = req.query
    try {
      const response = await this.service.getTransactionsFreq(limit)

      return res.status(200).json({
        status: 'success',
        data: response
      })
    } catch (error) {
      return res.status(400).json({
        status: 'fail',
        message: error.message
      })
    }
  }

  async getTransactionsTotalMonth(req, res) {
    const { limit } = req.query

    try {
      const response = await this.service.getTransactionsTotal(limit)

      return res.status(200).json({
        status: 'success',
        data: response
      })
    } catch (error) {
      return res.status(400).json({
        status: 'fail',
        message: error.message
      })
    }
  }
  async exportReportXlsx(req, res) {
    const { limit, search, start, end } = req.query

    try {
      const reports = await this.service.transactionsReport(limit || 500, search || '', start, end)
      const workbook = new ExcelJS.Workbook()
      workbook.creator = 'HMS'
      workbook.created = new Date()

      const sheet = workbook.addWorksheet('Laporan Transaksi', {
        views: [{ state: 'frozen', ySplit: 4 }]
      })

      // Title & Filter Metadata
      sheet.mergeCells('A1:N1')
      const titleCell = sheet.getCell('A1')
      titleCell.value = 'LAPORAN TRANSAKSI KAMAR'
      titleCell.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FF1E293B' } }
      titleCell.alignment = { vertical: 'middle', horizontal: 'left' }
      sheet.getRow(1).height = 24

      sheet.mergeCells('A2:N2')
      const periodText = start && end ? `${start} s/d ${end}` : 'Semua Periode'
      const searchText = search ? ` | Pencarian: "${search}"` : ''
      const metaCell = sheet.getCell('A2')
      metaCell.value = `Periode: ${periodText}${searchText} | Jumlah: ${reports.length} transaksi`
      metaCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF64748B' } }
      sheet.getRow(2).height = 18

      // Header Row (Row 4)
      const headers = [
        'No',
        'Invoice',
        'Kamar',
        'Asal Pemesanan',
        'Check-In',
        'Check-Out',
        'Kamar (Rp)',
        'Ekstra (Rp)',
        'Denda (Rp)',
        'POS / Sales (Rp)',
        'Diskon (Rp)',
        'Grand Total (Rp)',
        'Tanggal Settled',
        'Admin'
      ]

      const headerRow = sheet.getRow(4)
      headerRow.values = headers
      headerRow.height = 24
      headerRow.eachCell((cell) => {
        cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } }
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2563EB' } }
        cell.alignment = { vertical: 'middle', horizontal: 'center' }
        cell.border = {
          top: { style: 'thin', color: { argb: 'FF1D4ED8' } },
          bottom: { style: 'thin', color: { argb: 'FF1D4ED8' } },
          left: { style: 'thin', color: { argb: 'FF1D4ED8' } },
          right: { style: 'thin', color: { argb: 'FF1D4ED8' } }
        }
      })

      const formatYmdToDmy = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '-')

      let sumRoom = 0
      let sumExtra = 0
      let sumFines = 0
      let sumSales = 0
      let sumDiscount = 0
      let sumGrand = 0

      reports.forEach((r, idx) => {
        const totalRoom = Number(r.totalRoom || 0)
        const totalExtra = Number(r.totalExtra || 0)
        const totalFines = Number(r.totalFines || 0)
        const totalSales = Number(r.totalSales || 0)
        const discount = Number(r.discount || 0)
        const grandTotal = Number(r.grandTotal || 0)

        sumRoom += totalRoom
        sumExtra += totalExtra
        sumFines += totalFines
        sumSales += totalSales
        sumDiscount += discount
        sumGrand += grandTotal

        const settledStr = r.settledDate
          ? new Date(r.settledDate).toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' })
          : '-'

        const rowNum = 5 + idx
        const row = sheet.addRow([
          idx + 1,
          r.id,
          `#${r.number}`,
          r.source || '-',
          formatYmdToDmy(r.startDate),
          formatYmdToDmy(r.endDate),
          totalRoom,
          totalExtra,
          totalFines,
          totalSales,
          discount,
          { formula: `G${rowNum}+H${rowNum}+I${rowNum}+J${rowNum}-K${rowNum}`, result: grandTotal },
          settledStr,
          r.admin || '-'
        ])

        row.height = 20
        row.eachCell((cell, colNumber) => {
          cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF1F2937' } }
          cell.border = {
            top: { style: 'thin', color: { argb: 'FFE5E7EB' } },
            bottom: { style: 'thin', color: { argb: 'FFE5E7EB' } },
            left: { style: 'thin', color: { argb: 'FFE5E7EB' } },
            right: { style: 'thin', color: { argb: 'FFE5E7EB' } }
          }
          if (colNumber >= 7 && colNumber <= 12) {
            cell.numFmt = '#,##0'
            cell.alignment = { vertical: 'middle', horizontal: 'right' }
          } else if (colNumber === 1 || colNumber === 3 || colNumber === 5 || colNumber === 6 || colNumber === 13) {
            cell.alignment = { vertical: 'middle', horizontal: 'center' }
          } else {
            cell.alignment = { vertical: 'middle', horizontal: 'left' }
          }
        })
      })

      // Total Row (Excel SUM formulas referencing data rows)
      const firstDataRow = 5
      const lastDataRow = 4 + reports.length
      const hasData = reports.length > 0

      const totalRow = sheet.addRow([
        '',
        'TOTAL',
        '',
        '',
        '',
        '',
        hasData ? { formula: `SUM(G${firstDataRow}:G${lastDataRow})`, result: sumRoom } : 0,
        hasData ? { formula: `SUM(H${firstDataRow}:H${lastDataRow})`, result: sumExtra } : 0,
        hasData ? { formula: `SUM(I${firstDataRow}:I${lastDataRow})`, result: sumFines } : 0,
        hasData ? { formula: `SUM(J${firstDataRow}:J${lastDataRow})`, result: sumSales } : 0,
        hasData ? { formula: `SUM(K${firstDataRow}:K${lastDataRow})`, result: sumDiscount } : 0,
        hasData ? { formula: `SUM(L${firstDataRow}:L${lastDataRow})`, result: sumGrand } : 0,
        '',
        ''
      ])
      totalRow.height = 24
      totalRow.eachCell((cell, colNumber) => {
        cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF1E3A8A' } }
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFF6FF' } }
        cell.border = {
          top: { style: 'medium', color: { argb: 'FF93C5FD' } },
          bottom: { style: 'medium', color: { argb: 'FF93C5FD' } },
          left: { style: 'thin', color: { argb: 'FFBFDBFE' } },
          right: { style: 'thin', color: { argb: 'FFBFDBFE' } }
        }
        if (colNumber >= 7 && colNumber <= 12) {
          cell.numFmt = '#,##0'
          cell.alignment = { vertical: 'middle', horizontal: 'right' }
        } else {
          cell.alignment = { vertical: 'middle', horizontal: 'center' }
        }
      })

      // Column Widths
      sheet.columns = [
        { width: 6 },
        { width: 22 },
        { width: 10 },
        { width: 18 },
        { width: 13 },
        { width: 13 },
        { width: 15 },
        { width: 14 },
        { width: 14 },
        { width: 16 },
        { width: 14 },
        { width: 17 },
        { width: 15 },
        { width: 18 }
      ]

      const todayTag = new Date().toISOString().slice(0, 10).replace(/-/g, '')
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      res.setHeader('Content-Disposition', `attachment; filename="laporan-transaksi-${todayTag}.xlsx"`)

      await workbook.xlsx.write(res)
      res.end()
    } catch (error) {
      return res.status(400).json({
        status: 'fail',
        message: error.message
      })
    }
  }
}

module.exports = TransactionController
