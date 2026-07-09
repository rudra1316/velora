import pdfjsLib from './pdfjsSetup.js'
import { detectFontForText } from './pdfEditorFonts.js'

function transformItem(viewport, item) {
  const tx = pdfjsLib.Util.transform(viewport.transform, item.transform)
  const fontSize = Math.hypot(tx[2], tx[3]) || 12
  const x = tx[4]
  const y = tx[5] - fontSize
  const width = Math.max(
    (item.width || 0) * viewport.scale,
    item.str.length * fontSize * 0.45
  )
  return { text: item.str, x, y, fontSize, width, height: fontSize * 1.35 }
}

function groupIntoLines(items) {
  const sorted = [...items].sort((a, b) => a.y - b.y || a.x - b.x)
  const lines = []

  for (const item of sorted) {
    const text = item.text?.trim()
    if (!text) continue

    const existing = lines.find(
      line => Math.abs(line.y - item.y) < Math.max(line.fontSize, item.fontSize) * 0.55
        && item.x <= line.x + line.width + item.fontSize * 2
    )

    if (existing) {
      const gap = item.x - (existing.x + existing.width)
      existing.text += gap > existing.fontSize * 0.35 ? ` ${text}` : text
      existing.width = Math.max(existing.x + existing.width, item.x + item.width) - existing.x
      existing.fontSize = Math.max(existing.fontSize, item.fontSize)
      existing.height = existing.fontSize * 1.35
    } else {
      lines.push({ ...item, text })
    }
  }

  return lines
}

export async function extractPageTextBlocks(pdfPage, pageIndex, renderScale = 1.5, rotation = 0) {
  const viewport = pdfPage.getViewport({ scale: renderScale, rotation })
  const textContent = await pdfPage.getTextContent()
  const raw = textContent.items
    .filter(item => item.str && String(item.str).trim())
    .map(item => transformItem(viewport, item))

  const lines = groupIntoLines(raw)

  return lines.map((line, i) => ({
    id: `existing-${pageIndex}-${i}`,
    page: pageIndex,
    type: 'existing',
    text: line.text.trim(),
    originalText: line.text.trim(),
    x: line.x,
    y: line.y,
    width: Math.max(line.width, 40),
    height: line.height,
    fontSize: Math.max(8, Math.round(line.fontSize)),
    fontFamily: detectFontForText(line.text),
    color: '#111827',
    bold: false,
    italic: false,
    modified: false,
    hidden: false,
  }))
}

export async function extractAllTextBlocks(pdfDoc, renderScale = 1.5) {
  const blocks = []
  for (let i = 0; i < pdfDoc.numPages; i++) {
    const page = await pdfDoc.getPage(i + 1)
    const pageBlocks = await extractPageTextBlocks(page, i, renderScale)
    blocks.push(...pageBlocks)
  }
  return blocks
}
