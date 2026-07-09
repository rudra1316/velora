import { PDFDocument, StandardFonts, rgb, degrees } from 'pdf-lib'

const STYLE_FONT = {
  classic: { font: StandardFonts.HelveticaOblique, size: 22 },
  elegant: { font: StandardFonts.TimesRomanItalic, size: 26 },
  modern: { font: StandardFonts.HelveticaBoldOblique, size: 22 },
  formal: { font: StandardFonts.TimesRomanBoldItalic, size: 22 },
  handwritten: { font: StandardFonts.HelveticaOblique, size: 24 },
  brush: { font: StandardFonts.TimesRomanItalic, size: 26 },
  luxury: { font: StandardFonts.TimesRomanItalic, size: 28 },
  casual: { font: StandardFonts.HelveticaOblique, size: 24 },
  professional: { font: StandardFonts.TimesRomanItalic, size: 23 },
  minimal: { font: StandardFonts.HelveticaOblique, size: 25 },
  bold: { font: StandardFonts.HelveticaBoldOblique, size: 22 },
  legal: { font: StandardFonts.TimesRomanBold, size: 20 },
}

function hexToRgb(hex) {
  const h = hex.replace('#', '')
  return rgb(
    parseInt(h.slice(0, 2), 16) / 255,
    parseInt(h.slice(2, 4), 16) / 255,
    parseInt(h.slice(3, 5), 16) / 255,
  )
}

export const SIGNATURE_POSITIONS = [
  { id: 'top-left', label: 'Top Left' },
  { id: 'top-right', label: 'Top Right' },
  { id: 'center', label: 'Center' },
  { id: 'bottom-left', label: 'Bottom Left' },
  { id: 'bottom-right', label: 'Bottom Right' },
  { id: 'bottom-center', label: 'Bottom Center' },
]

export function getSignatureCoords(position, pageWidth, pageHeight, boxWidth, boxHeight) {
  const margin = 40
  const pos = position || 'bottom-right'

  if (pos === 'top-left') {
    return { x: margin, y: pageHeight - boxHeight - margin }
  }
  if (pos === 'top-right') {
    return { x: pageWidth - boxWidth - margin, y: pageHeight - boxHeight - margin }
  }
  if (pos === 'center') {
    return { x: (pageWidth - boxWidth) / 2, y: (pageHeight - boxHeight) / 2 }
  }
  if (pos === 'bottom-left') {
    return { x: margin, y: margin }
  }
  if (pos === 'bottom-center') {
    return { x: (pageWidth - boxWidth) / 2, y: margin }
  }
  return { x: pageWidth - boxWidth - margin, y: margin }
}

async function embedImageFromDataUrl(doc, dataUrl) {
  const base64 = dataUrl.split(',')[1]
  const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0))
  if (dataUrl.includes('image/png')) return doc.embedPng(bytes)
  return doc.embedJpg(bytes)
}

export async function applySignatureToPdf(file, config) {
  const doc = await PDFDocument.load(await file.arrayBuffer())
  const pages = doc.getPages()
  if (!pages.length) throw new Error('PDF has no pages')

  const pageIndex = Math.min(Math.max(Number(config.targetPage) - 1, 0), pages.length - 1)
  const page = pages[pageIndex]
  const { width, height } = page.getSize()
  const color = hexToRgb(config.color || '#111827')
  const scale = Math.max(0.5, Math.min(Number(config.signatureScale) || 1, 2))
  const rotation = Number(config.signatureRotation) || 0
  const boxWidth = 220 * scale
  const boxHeight = (config.signatureKind === 'digital' ? 96 : 64) * scale

  let x
  let y
  if (config.positionX != null && config.positionY != null) {
    x = Math.max(0, Math.min(width - boxWidth, Number(config.positionX)))
    y = Math.max(0, Math.min(height - boxHeight, Number(config.positionY)))
  } else {
    ({ x, y } = getSignatureCoords(config.placement, width, height, boxWidth, boxHeight))
  }

  const fontRegular = await doc.embedFont(StandardFonts.Helvetica)
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold)
  const contentX = x + 8 * scale
  let contentY = y + (config.signatureKind === 'digital' ? 38 : 22) * scale

  if (config.signatureKind === 'digital') {
    page.drawRectangle({
      x, y, width: boxWidth, height: boxHeight,
      borderColor: rgb(0.08, 0.45, 0.25),
      borderWidth: 2,
      color: rgb(0.95, 1, 0.97),
    })
    page.drawText('DIGITALLY SIGNED', {
      x: x + 12 * scale, y: y + boxHeight - 20 * scale, size: 8 * scale, font: fontBold, color: rgb(0.08, 0.45, 0.25),
    })
    page.drawText(new Date().toLocaleString(), {
      x: x + 12 * scale, y: y + 12 * scale, size: 7 * scale, font: fontRegular, color: rgb(0.4, 0.4, 0.4),
    })
  }

  if (config.activeTab === 'stamp') {
    const stampText = (config.companyStampText || 'APPROVED').toUpperCase()
    page.drawEllipse({
      x: x + boxWidth / 2 - 55 * scale,
      y: y + 18 * scale,
      xScale: 55 * scale,
      yScale: 22 * scale,
      borderColor: rgb(0.08, 0.55, 0.28),
      borderWidth: 3,
      color: rgb(1, 1, 1),
      opacity: 0.1,
    })
    page.drawText(stampText, {
      x: x + boxWidth / 2 - fontBold.widthOfTextAtSize(stampText, 14 * scale) / 2,
      y: y + 28 * scale,
      size: 14 * scale,
      font: fontBold,
      color: rgb(0.08, 0.55, 0.28),
      rotate: degrees(-8 + rotation),
    })
  } else if (config.inputMode === 'draw' && config.drawDataUrl) {
    const img = await embedImageFromDataUrl(doc, config.drawDataUrl)
    const imgW = 180 * scale
    const imgH = (img.height / img.width) * imgW
    page.drawImage(img, {
      x: contentX,
      y: contentY,
      width: imgW,
      height: Math.min(imgH, 52 * scale),
      rotate: degrees(rotation),
    })
  } else if (config.inputMode === 'upload' && config.uploadDataUrl) {
    const img = await embedImageFromDataUrl(doc, config.uploadDataUrl)
    const imgW = 180 * scale
    const imgH = (img.height / img.width) * imgW
    page.drawImage(img, {
      x: contentX,
      y: contentY,
      width: imgW,
      height: Math.min(imgH, 52 * scale),
      rotate: degrees(rotation),
    })
  } else {
    const style = STYLE_FONT[config.styleId] || STYLE_FONT.classic
    const font = await doc.embedFont(style.font)
    const text = config.activeTab === 'initials'
      ? (config.initials || 'RN')
      : (config.fullName || 'Signed')
    const size = (config.activeTab === 'initials' ? style.size + 4 : style.size) * scale
    page.drawText(text, {
      x: contentX,
      y: contentY,
      size,
      font,
      color,
      rotate: degrees(rotation),
    })
  }

  if (config.includeDateStamp) {
    page.drawText(`Signed: ${new Date().toLocaleDateString()}`, {
      x: contentX,
      y: y + 8 * scale,
      size: 8 * scale,
      font: fontRegular,
      color: rgb(0.35, 0.35, 0.35),
    })
  }

  if (config.includeInitials && config.activeTab !== 'initials') {
    const initFont = await doc.embedFont(STYLE_FONT.classic.font)
    page.drawText(`Initials: ${config.initials}`, {
      x: contentX,
      y: y + (config.includeDateStamp ? 18 : 8) * scale,
      size: 9 * scale,
      font: initFont,
      color: rgb(0.35, 0.35, 0.35),
    })
  }

  if (config.includeName) {
    page.drawText(config.fullName, {
      x: contentX,
      y: y + boxHeight - (config.signatureKind === 'digital' ? 34 : 12) * scale,
      size: 9 * scale,
      font: fontRegular,
      color: rgb(0.3, 0.3, 0.3),
    })
  }

  return {
    blob: new Blob([await doc.save()], { type: 'application/pdf' }),
    pageNumber: pageIndex + 1,
    positionX: x,
    positionY: y,
  }
}
