import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType
} from 'docx'

const FONT_NAME = 'Times New Roman'

const TABLE_BORDERS = {
  top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
  left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
  right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
  insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
  insideVertical: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' }
}

const CELL_MARGINS = {
  top: 80,
  bottom: 80,
  left: 100,
  right: 100
}

function makeCell(text, options = {}) {
  const {
    bold = false,
    italics = false,
    size = 22, // 11pt
    color = '0F172A',
    alignment = AlignmentType.LEFT,
    shadingFill = null,
    widthPercent = null,
    columnSpan = 1
  } = options

  return new TableCell({
    columnSpan,
    verticalAlign: VerticalAlign.CENTER,
    margins: CELL_MARGINS,
    ...(widthPercent != null
      ? { width: { size: widthPercent, type: WidthType.PERCENTAGE } }
      : {}),
    ...(shadingFill
      ? { shading: { type: ShadingType.CLEAR, color: 'auto', fill: shadingFill } }
      : {}),
    children: [
      new Paragraph({
        alignment,
        spacing: { before: 0, after: 0 },
        children: [
          new TextRun({
            text: String(text ?? ''),
            font: FONT_NAME,
            bold,
            italics,
            size,
            color
          })
        ]
      })
    ]
  })
}

function buildGroupsTable(groups) {
  const maxRows = Math.max(...groups.map((g) => g.teams.length), 0)
  const sttWidth = 10
  const groupColWidth = Math.floor((100 - sttWidth) / groups.length)

  const headerRow = new TableRow({
    tableHeader: true,
    children: [
      makeCell('STT', {
        bold: true,
        alignment: AlignmentType.CENTER,
        shadingFill: 'DBEAFE',
        color: '1E3A8A',
        widthPercent: sttWidth
      }),
      ...groups.map((g) =>
        makeCell(`${g.name} (${g.teams.length} đội)`, {
          bold: true,
          alignment: AlignmentType.CENTER,
          shadingFill: 'DBEAFE',
          color: '1E3A8A',
          widthPercent: groupColWidth
        })
      )
    ]
  })

  const dataRows = []
  for (let i = 0; i < maxRows; i++) {
    dataRows.push(
      new TableRow({
        children: [
          makeCell(String(i + 1), {
            alignment: AlignmentType.CENTER,
            widthPercent: sttWidth
          }),
          ...groups.map((g) =>
            makeCell(g.teams[i] || '', {
              bold: Boolean(g.teams[i]),
              alignment: AlignmentType.LEFT,
              widthPercent: groupColWidth
            })
          )
        ]
      })
    )
  }

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: TABLE_BORDERS,
    rows: [headerRow, ...dataRows]
  })
}

function buildScheduleTable(group) {
  const colWidths = {
    round: 11,
    home: 23,
    vs: 6,
    away: 23,
    time: 21,
    note: 16
  }

  const headerRow = new TableRow({
    tableHeader: true,
    children: [
      makeCell('Vòng', {
        bold: true,
        alignment: AlignmentType.CENTER,
        shadingFill: 'E2E8F0',
        widthPercent: colWidths.round
      }),
      makeCell('Đội 1', {
        bold: true,
        alignment: AlignmentType.CENTER,
        shadingFill: 'E2E8F0',
        widthPercent: colWidths.home
      }),
      makeCell('VS', {
        bold: true,
        alignment: AlignmentType.CENTER,
        shadingFill: 'E2E8F0',
        widthPercent: colWidths.vs
      }),
      makeCell('Đội 2', {
        bold: true,
        alignment: AlignmentType.CENTER,
        shadingFill: 'E2E8F0',
        widthPercent: colWidths.away
      }),
      makeCell('Giờ thi đấu / Sân', {
        bold: true,
        alignment: AlignmentType.CENTER,
        shadingFill: 'E2E8F0',
        widthPercent: colWidths.time
      }),
      makeCell('Ghi chú', {
        bold: true,
        alignment: AlignmentType.CENTER,
        shadingFill: 'E2E8F0',
        widthPercent: colWidths.note
      })
    ]
  })

  const rows = [headerRow]

  group.schedule.forEach((roundObj) => {
    roundObj.matches.forEach((m, idx) => {
      const noteText =
        m.backToBackTeams && m.backToBackTeams.length > 0
          ? `Đá liên tiếp: ${m.backToBackTeams.join(', ')}`
          : ''

      rows.push(
        new TableRow({
          children: [
            makeCell(idx === 0 ? `Vòng ${roundObj.round}` : '', {
              bold: idx === 0,
              alignment: AlignmentType.CENTER,
              color: '1A73E8',
              widthPercent: colWidths.round
            }),
            makeCell(m.home, {
              bold: true,
              alignment: AlignmentType.RIGHT,
              widthPercent: colWidths.home
            }),
            makeCell('vs', {
              bold: true,
              alignment: AlignmentType.CENTER,
              color: '64748B',
              size: 20,
              widthPercent: colWidths.vs
            }),
            makeCell(m.away, {
              bold: true,
              alignment: AlignmentType.LEFT,
              widthPercent: colWidths.away
            }),
            makeCell(m.time || '', {
              alignment: AlignmentType.CENTER,
              widthPercent: colWidths.time
            }),
            makeCell(noteText, {
              italics: Boolean(noteText),
              size: 19,
              color: 'B45309',
              alignment: AlignmentType.LEFT,
              widthPercent: colWidths.note
            })
          ]
        })
      )
    })

    if (roundObj.byeTeam) {
      rows.push(
        new TableRow({
          children: [
            makeCell(`Vòng ${roundObj.round}`, {
              alignment: AlignmentType.CENTER,
              italics: true,
              size: 20,
              color: '92400E',
              shadingFill: 'FEF3C7',
              widthPercent: colWidths.round
            }),
            makeCell(`Nghỉ lượt này: ${roundObj.byeTeam}`, {
              columnSpan: 5,
              italics: true,
              size: 20,
              color: '92400E',
              shadingFill: 'FEF3C7',
              alignment: AlignmentType.LEFT
            })
          ]
        })
      )
    }
  })

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: TABLE_BORDERS,
    rows
  })
}

export async function exportScheduleToWord(groups, modeNote = '') {
  if (!groups || !groups.length) return

  const children = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 100 },
      children: [
        new TextRun({
          text: 'KẾT QUẢ BỐC THĂM CHIA BẢNG & LỊCH THI ĐẤU',
          font: FONT_NAME,
          bold: true,
          size: 32, // 16pt
          color: '0F172A'
        })
      ]
    })
  ]

  if (modeNote) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 240 },
        children: [
          new TextRun({
            text: modeNote,
            font: FONT_NAME,
            italics: true,
            size: 22,
            color: '475569'
          })
        ]
      })
    )
  }

  // PHẦN 1: CHIA BẢNG
  children.push(
    new Paragraph({
      spacing: { before: 120, after: 120 },
      children: [
        new TextRun({
          text: 'I. DANH SÁCH CHIA BẢNG ĐẤU',
          font: FONT_NAME,
          bold: true,
          size: 26, // 13pt
          color: '1A73E8'
        })
      ]
    }),
    buildGroupsTable(groups)
  )

  // PHẦN 2: LỊCH THI ĐẤU (SAU BẢNG CHIA BẢNG)
  children.push(
    new Paragraph({
      spacing: { before: 320, after: 120 },
      children: [
        new TextRun({
          text: 'II. LỊCH THI ĐẤU & GIỜ THI ĐẤU',
          font: FONT_NAME,
          bold: true,
          size: 26, // 13pt
          color: '1A73E8'
        })
      ]
    })
  )

  groups.forEach((group, idx) => {
    children.push(
      new Paragraph({
        spacing: { before: idx === 0 ? 80 : 240, after: 100 },
        children: [
          new TextRun({
            text: `${group.name} (${group.teams.length} đội)`,
            font: FONT_NAME,
            bold: true,
            size: 24, // 12pt
            color: '0F172A'
          })
        ]
      }),
      buildScheduleTable(group)
    )
  })

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 720,
              right: 720,
              bottom: 720,
              left: 720
            }
          }
        },
        children
      }
    ]
  })

  const blob = await Packer.toBlob(doc)
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'chia-bang-va-lich-thi-dau.docx'
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
