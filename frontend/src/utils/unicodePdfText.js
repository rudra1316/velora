import { rgb } from 'pdf-lib'
import { detectFontForChar, embedPdfFont, ensurePdfFontkit } from './pdfEditorFonts.js'

export function splitTextIntoFontRuns(text) {
  const value = String(text || '')
  if (!value) return [{ text: '', font: 'Noto Sans' }]

  const runs = []
  let buffer = ''
  let activeFont = detectFontForChar(value[0])

  for (const char of value) {
    const charFont = detectFontForChar(char)
    if (charFont !== activeFont && buffer) {
      runs.push({ text: buffer, font: activeFont })
      buffer = char
      activeFont = charFont
    } else {
      buffer += char
      activeFont = charFont
    }
  }

  if (buffer) runs.push({ text: buffer, font: activeFont })
  return runs
}

export async function getUnicodePdfFont(pdfDoc, cache, fontFamily, bold = false) {
  ensurePdfFontkit(pdfDoc)
  const key = `${fontFamily}-${bold ? 'bold' : 'regular'}`
  if (!cache.has(key)) {
    cache.set(key, await embedPdfFont(pdfDoc, fontFamily, bold))
  }
  return cache.get(key)
}

export async function drawUnicodeText(page, text, x, y, options = {}) {
  const {
    pdfDoc,
    fontCache,
    size = 11,
    color = rgb(0.12, 0.12, 0.12),
    bold = false,
  } = options

  let cursorX = x
  for (const run of splitTextIntoFontRuns(text)) {
    if (!run.text) continue
    const font = await getUnicodePdfFont(pdfDoc, fontCache, run.font, bold)
    page.drawText(run.text, {
      x: cursorX,
      y,
      size,
      font,
      color,
    })
    cursorX += font.widthOfTextAtSize(run.text, size)
  }
}

export async function drawPaginatedUnicodeText(pdfDoc, text, pageSize, options = {}) {
  const {
    title,
    titleSize = 14,
    bodySize = 11,
    topMargin = 48,
    lineHeight = 15,
    wrapAt = 92,
    titleColor = rgb(0.05, 0.45, 0.35),
    bodyColor = rgb(0.12, 0.12, 0.12),
  } = options

  const fontCache = new Map()
  const lines = wrapUnicodeLines(text, wrapAt)
  let page = pdfDoc.addPage(pageSize)
  let y = pageSize[1] - topMargin

  if (title) {
    await drawUnicodeText(page, title.slice(0, 120), 40, y, {
      pdfDoc,
      fontCache,
      size: titleSize,
      color: titleColor,
      bold: true,
    })
    y -= titleSize + 12
  }

  for (const line of lines) {
    if (y < 48) {
      page = pdfDoc.addPage(pageSize)
      y = pageSize[1] - topMargin
    }
    if (line) {
      await drawUnicodeText(page, line.slice(0, 240), 40, y, {
        pdfDoc,
        fontCache,
        size: bodySize,
        color: bodyColor,
      })
    }
    y -= lineHeight
  }

  return pdfDoc.save()
}

/** Faster path for very large documents (single embedded font, fewer async steps). */
export async function drawPaginatedSingleFont(pdfDoc, text, pageSize, options = {}) {
  const {
    title,
    titleSize = 14,
    bodySize = 11,
    topMargin = 48,
    lineHeight = 15,
    wrapAt = 92,
    titleColor = rgb(0.05, 0.45, 0.35),
    bodyColor = rgb(0.12, 0.12, 0.12),
    fontFamily = 'Noto Sans',
  } = options

  const fontCache = new Map()
  const lines = wrapUnicodeLines(text, wrapAt)
  let page = pdfDoc.addPage(pageSize)
  let y = pageSize[1] - topMargin

  if (title) {
    await drawUnicodeText(page, title.slice(0, 120), 40, y, {
      pdfDoc,
      fontCache,
      size: titleSize,
      color: titleColor,
      bold: true,
    })
    y -= titleSize + 12
  }

  const bodyFont = await getUnicodePdfFont(pdfDoc, fontCache, fontFamily, false)

  for (const line of lines) {
    if (y < 48) {
      page = pdfDoc.addPage(pageSize)
      y = pageSize[1] - topMargin
    }
    if (line) {
      const clipped = line.slice(0, 240)
      try {
        page.drawText(clipped, { x: 40, y, size: bodySize, font: bodyFont, color: bodyColor })
      } catch (_) {
        await drawUnicodeText(page, clipped, 40, y, {
          pdfDoc,
          fontCache,
          size: bodySize,
          color: bodyColor,
        })
      }
    }
    y -= lineHeight
  }

  return pdfDoc.save()
}

function wrapUnicodeLines(text, maxChars = 92) {
  const lines = []
  for (const paragraph of String(text || '').split('\n')) {
    const trimmed = paragraph.trim()
    if (!trimmed) {
      lines.push('')
      continue
    }

    const words = trimmed.split(/\s+/)
    let current = ''
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word
      if ([...candidate].length <= maxChars) {
        current = candidate
        continue
      }
      if (current) lines.push(current)
      if ([...word].length > maxChars) {
        let chunk = ''
        for (const char of word) {
          const next = chunk + char
          if ([...next].length > maxChars) {
            if (chunk) lines.push(chunk)
            chunk = char
          } else {
            chunk = next
          }
        }
        current = chunk
      } else {
        current = word
      }
    }
    if (current) lines.push(current)
  }
  return lines.length ? lines : ['']
}

export { wrapUnicodeLines }
