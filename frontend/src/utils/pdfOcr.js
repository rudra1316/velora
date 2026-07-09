import { Document, Packer, Paragraph, TextRun } from 'docx'

async function getPdfJs() {
  const pdfjsLib = await import('pdfjs-dist')
  pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'
  return pdfjsLib
}

async function renderPageImage(pdf, pageNum, scale = 2) {
  const page = await pdf.getPage(pageNum)
  const viewport = page.getViewport({ scale })
  const canvas = document.createElement('canvas')
  canvas.width = viewport.width
  canvas.height = viewport.height
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  await page.render({ canvasContext: ctx, viewport }).promise
  return canvas
}

export async function extractPdfTextPages(file) {
  const pdfjsLib = await getPdfJs()
  const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise
  const pages = []

  for (let i = 1; i <= pdf.numPages; i += 1) {
    const page = await pdf.getPage(i)
    const content = await page.getTextContent()
    pages.push(content.items.map(item => item.str).join(' ').replace(/\s+/g, ' ').trim())
  }

  return pages
}

export function pdfNeedsOcr(pages) {
  const combined = pages.join(' ').trim()
  if (combined.length < 80) return true
  const sparsePages = pages.filter(page => (page || '').trim().length < 40).length
  return sparsePages >= Math.max(1, Math.ceil(pages.length * 0.6))
}

export async function ocrPdfPages(file, onProgress) {
  const pdfjsLib = await getPdfJs()
  const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise
  const { createWorker } = await import('tesseract.js')
  const worker = await createWorker('eng')
  const pages = []

  try {
    for (let i = 1; i <= pdf.numPages; i += 1) {
      onProgress?.({
        step: 'ocr',
        percent: Math.round(10 + ((i - 1) / pdf.numPages) * 75),
        label: `OCR page ${i} of ${pdf.numPages}…`,
      })
      const canvas = await renderPageImage(pdf, i)
      const { data } = await worker.recognize(canvas)
      pages.push((data.text || '').trim())
    }
  } finally {
    await worker.terminate()
  }

  return pages
}

export async function pagesToDocx(pages, sourceName = 'document') {
  const children = pages.flatMap((page, index) => [
    new Paragraph({
      children: [new TextRun({ text: `Page ${index + 1}`, bold: true })],
      spacing: { before: index === 0 ? 0 : 280, after: 120 },
    }),
    ...((page || 'No text detected on this page.').split(/\n+/).filter(Boolean).map(line =>
      new Paragraph({
        children: [new TextRun(line.slice(0, 900))],
        spacing: { after: 80 },
      })
    )),
  ])

  const doc = new Document({
    sections: [{
      properties: {},
      children: children.length
        ? children
        : [new Paragraph('No text could be extracted from this PDF.')],
    }],
  })

  const buffer = await Packer.toArrayBuffer(doc)
  return {
    bytes: buffer,
    filename: `${sourceName.replace(/\.pdf$/i, '')}_OCR.docx`,
    usedOcr: true,
  }
}

export async function pdfToWordWithOcr(file, options = {}) {
  const forceOcr = Boolean(options.useOcr)
  const textPages = await extractPdfTextPages(file)
  const shouldOcr = forceOcr || pdfNeedsOcr(textPages)

  if (!shouldOcr) {
    const result = await pagesToDocx(textPages, file.name)
    return {
      bytes: result.bytes,
      filename: file.name.replace(/\.pdf$/i, '.docx'),
      usedOcr: false,
    }
  }

  const ocrPages = await ocrPdfPages(file, options.onProgress)
  const result = await pagesToDocx(ocrPages, file.name)
  return {
    bytes: result.bytes,
    filename: result.filename,
    usedOcr: true,
  }
}
