import { PDFDocument, rgb, StandardFonts } from 'pdf-lib'

const PAGE = { width: 612, height: 792 }
const MARGIN = 40
const BOTTOM = 50

function sanitize(text) {
  return String(text ?? '')
    .replace(/\u2013|\u2014/g, '-')
    .replace(/\u2022/g, '-')
    .replace(/[^\x20-\x7E]/g, '')
    .trim()
}

function wrapLines(text, font, size, maxWidth) {
  const clean = sanitize(text)
  if (!clean) return []

  const words = clean.split(/\s+/)
  const lines = []
  let line = ''

  for (const word of words) {
    const next = line ? `${line} ${word}` : word
    if (font.widthOfTextAtSize(next, size) <= maxWidth) {
      line = next
    } else {
      if (line) lines.push(line)
      line = word
    }
  }
  if (line) lines.push(line)
  return lines
}

export async function buildResumePdf(data) {
  const doc = await PDFDocument.create()
  const fontR = await doc.embedFont(StandardFonts.Helvetica)
  const fontB = await doc.embedFont(StandardFonts.HelveticaBold)
  const green = rgb(0.086, 0.639, 0.216)
  const dark = rgb(0.11, 0.11, 0.11)
  const gray = rgb(0.42, 0.42, 0.42)

  let page = doc.addPage([PAGE.width, PAGE.height])
  let y = PAGE.height - MARGIN
  const contentWidth = PAGE.width - MARGIN * 2

  const newPage = () => {
    page = doc.addPage([PAGE.width, PAGE.height])
    y = PAGE.height - MARGIN
  }

  const ensureSpace = (height) => {
    if (y - height < BOTTOM) newPage()
  }

  const drawLines = (lines, x, opts = {}) => {
    const size = opts.size || 10
    const lineHeight = opts.lineHeight || size + 3
    const font = opts.bold ? fontB : fontR
    ensureSpace(lines.length * lineHeight)
    for (const line of lines) {
      page.drawText(line, {
        x,
        y,
        size,
        font,
        color: opts.color || dark,
        maxWidth: opts.maxWidth || contentWidth,
      })
      y -= lineHeight
    }
  }

  const drawHeading = (label) => {
    ensureSpace(20)
    y -= 8
    drawLines([label], MARGIN, { size: 9, bold: true, color: green, lineHeight: 12 })
    y -= 4
  }

  const drawWrapped = (text, opts = {}) => {
    const size = opts.size || 9
    const font = opts.bold ? fontB : fontR
    const maxWidth = opts.maxWidth || contentWidth
    const lines = wrapLines(text, font, size, maxWidth)
    drawLines(lines, opts.x ?? MARGIN, { ...opts, lineHeight: size + 3 })
  }

  // Header
  drawLines([sanitize(data.name) || 'Your Name'], MARGIN, { size: 22, bold: true, lineHeight: 26 })
  if (data.title) {
    drawLines([sanitize(data.title)], MARGIN, { size: 12, bold: true, color: green, lineHeight: 16 })
  }

  const contact = [
    data.email,
    data.phone,
    data.location,
    data.linkedin,
  ].filter(Boolean).map(sanitize).join('   |   ')

  if (contact) {
    drawWrapped(contact, { size: 9, color: gray })
  }

  ensureSpace(12)
  page.drawLine({
    start: { x: MARGIN, y },
    end: { x: PAGE.width - MARGIN, y },
    thickness: 1.5,
    color: green,
  })
  y -= 16

  if (data.summary) {
    drawHeading('PROFESSIONAL SUMMARY')
    drawWrapped(data.summary, { size: 9, color: gray })
    y -= 6
  }

  if (data.experience?.length) {
    drawHeading('EXPERIENCE')
    for (const exp of data.experience) {
      const role = sanitize(exp.role)
      const company = sanitize(exp.company)
      const period = sanitize(exp.period)
      if (!role && !company) continue

      ensureSpace(40)
      page.drawText(role || company, {
        x: MARGIN,
        y,
        size: 10,
        font: fontB,
        color: dark,
      })
      if (period) {
        const periodWidth = fontR.widthOfTextAtSize(period, 9)
        page.drawText(period, {
          x: PAGE.width - MARGIN - periodWidth,
          y,
          size: 9,
          font: fontR,
          color: gray,
        })
      }
      y -= 13

      if (role && company) {
        drawWrapped(company, { size: 9, color: gray })
      }

      for (const pt of exp.points || []) {
        if (!sanitize(pt)) continue
        drawWrapped(`- ${sanitize(pt)}`, { size: 9, color: gray, x: MARGIN + 10, maxWidth: contentWidth - 10 })
      }
      y -= 4
    }
  }

  if (data.education?.length) {
    drawHeading('EDUCATION')
    for (const edu of data.education) {
      const degree = sanitize(edu.degree)
      const school = sanitize(edu.school)
      const period = sanitize(edu.period)
      const gpa = sanitize(edu.gpa)
      if (!degree && !school) continue

      ensureSpace(30)
      page.drawText(degree || school, {
        x: MARGIN,
        y,
        size: 10,
        font: fontB,
        color: dark,
      })
      if (period) {
        const periodWidth = fontR.widthOfTextAtSize(period, 9)
        page.drawText(period, {
          x: PAGE.width - MARGIN - periodWidth,
          y,
          size: 9,
          font: fontR,
          color: gray,
        })
      }
      y -= 13

      const detail = [school, gpa].filter(Boolean).join(' - ')
      if (detail && degree) drawWrapped(detail, { size: 9, color: gray })
      y -= 4
    }
  }

  if (data.skills?.length) {
    drawHeading('SKILLS')
    drawWrapped(data.skills.map(sanitize).filter(Boolean).join('  |  '), { size: 9, color: gray })
    y -= 4
  }

  if (data.certifications?.length) {
    drawHeading('CERTIFICATIONS')
    for (const cert of data.certifications) {
      const line = sanitize(cert)
      if (!line) continue
      drawWrapped(`- ${line}`, { size: 9, color: gray })
    }
  }

  return doc.save()
}
