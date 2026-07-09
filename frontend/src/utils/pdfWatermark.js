import { PDFDocument, StandardFonts, rgb, degrees } from 'pdf-lib'
import { BRAND_NAME } from '../config/brand.js'

export async function addVeloraWatermark(blob) {
  const bytes = await blob.arrayBuffer()
  const doc = await PDFDocument.load(bytes)
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const label = BRAND_NAME || 'Velora'

  for (const page of doc.getPages()) {
    const { width, height } = page.getSize()
    const fontSize = Math.max(18, Math.min(width, height) * 0.06)
    const textWidth = font.widthOfTextAtSize(label, fontSize)

    page.drawText(label, {
      x: (width - textWidth) / 2,
      y: height / 2,
      size: fontSize,
      font,
      color: rgb(0.75, 0.75, 0.75),
      opacity: 0.35,
      rotate: degrees(-35),
    })
  }

  return new Blob([await doc.save()], { type: 'application/pdf' })
}
