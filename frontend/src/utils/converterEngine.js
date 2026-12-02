import { PDFDocument, rgb } from 'pdf-lib'
import { Document, Packer, Paragraph, TextRun } from 'docx'
import pptxgen from 'pptxgenjs'
import JSZip from 'jszip'
import { drawUnicodeText, drawPaginatedUnicodeText, drawPaginatedSingleFont, wrapUnicodeLines } from './unicodePdfText.js'
import { pdfToWordWithOcr } from './pdfOcr.js'

import { getPdfJs } from './pdfjsSetup.js'

export async function embedImage(doc, file) {
  const bytes = await file.arrayBuffer()
  if (file.type === 'image/png') return doc.embedPng(bytes)
  if (file.type === 'image/jpeg') return doc.embedJpg(bytes)

  const url = URL.createObjectURL(file)
  try {
    const image = await new Promise((resolve, reject) => {
      const img = new window.Image()
      img.onload = () => resolve(img)
      img.onerror = reject
      img.src = url
    })
    const canvas = document.createElement('canvas')
    canvas.width = image.naturalWidth
    canvas.height = image.naturalHeight
    canvas.getContext('2d').drawImage(image, 0, 0)
    const pngBytes = await new Promise((resolve, reject) => {
      canvas.toBlob(blob => {
        if (!blob) {
          reject(new Error('Could not process this image. Try JPG or PNG instead.'))
          return
        }
        blob.arrayBuffer().then(resolve).catch(reject)
      }, 'image/png')
    })
    return doc.embedPng(pngBytes)
  } finally {
    URL.revokeObjectURL(url)
  }
}

const IMAGE_PAGE_SIZES = {
  a4: [595, 842],
  letter: [612, 792],
  legal: [612, 1008],
}

const IMAGE_MARGIN_PT = {
  none: 0,
  small: 24,
  big: 72,
}

function normalizeImagePdfOptions(options = {}) {
  if (typeof options === 'string') return { pageSize: options, orientation: 'portrait', margin: 'none' }
  return {
    pageSize: options.pageSize || 'a4',
    orientation: options.orientation || 'portrait',
    margin: options.margin || 'none',
  }
}

function getImagePageDimensions(pageSize, orientation, imgW, imgH) {
  if (pageSize === 'fit') {
    if (orientation === 'landscape') return [Math.max(imgW, imgH), Math.min(imgW, imgH)]
    return [Math.min(imgW, imgH), Math.max(imgW, imgH)]
  }
  const [w, h] = IMAGE_PAGE_SIZES[pageSize] || IMAGE_PAGE_SIZES.a4
  return orientation === 'landscape' ? [h, w] : [w, h]
}

function drawImageOnPdfPage(page, img, pageW, pageH, margin) {
  const inset = IMAGE_MARGIN_PT[margin] ?? 0
  const areaW = pageW - inset * 2
  const areaH = pageH - inset * 2
  const scale = Math.min(areaW / img.width, areaH / img.height)
  const drawW = img.width * scale
  const drawH = img.height * scale
  page.drawImage(img, {
    x: (pageW - drawW) / 2,
    y: (pageH - drawH) / 2,
    width: drawW,
    height: drawH,
  })
}

export async function imageToPDF(file, options = 'fit') {
  const opts = normalizeImagePdfOptions(options)
  const doc = await PDFDocument.create()
  const img = await embedImage(doc, file)
  const [pw, ph] = getImagePageDimensions(opts.pageSize, opts.orientation, img.width, img.height)
  const page = doc.addPage([pw, ph])
  drawImageOnPdfPage(page, img, pw, ph, opts.margin)
  return doc.save()
}

export async function multiImagesToPDF(files, options = 'fit') {
  const opts = normalizeImagePdfOptions(options)
  const doc = await PDFDocument.create()
  for (const file of files) {
    const img = await embedImage(doc, file)
    const [pw, ph] = getImagePageDimensions(opts.pageSize, opts.orientation, img.width, img.height)
    const page = doc.addPage([pw, ph])
    drawImageOnPdfPage(page, img, pw, ph, opts.margin)
  }
  return doc.save()
}

export async function csvToPDF(file, pageSize = 'a4') {
  const text = await file.text()
  const doc = await PDFDocument.create()
  const rows = text.split(/\r?\n/).filter(Boolean).slice(0, 500)
  const body = rows.map((row, ri) => {
    const cells = row.split(',').map(c => c.trim().slice(0, 40))
    return (ri === 0 ? cells.join('  |  ') : cells.join('  |  ')).slice(0, 110)
  }).join('\n')

  return drawPaginatedUnicodeText(doc, body, pageSizeFromOption(pageSize), {
    title: file.name.replace(/\.csv$/i, ''),
    bodySize: 9,
    lineHeight: 14,
  })
}

export async function htmlToPDF(file) {
  const html = await file.text()
  const doc = await PDFDocument.create()
  const plain = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return drawPaginatedUnicodeText(doc, plain, pageSizeFromOption('a4'))
}

function pageSizeFromOption(pageSize = 'a4') {
  if (pageSize === 'letter') return [612, 792]
  if (pageSize === 'legal') return [612, 1008]
  return [595, 842]
}

function decodeXmlEntities(value) {
  return String(value || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
}

function extractPlainTextFromXml(xml) {
  return decodeXmlEntities(
    String(xml || '')
      .replace(/<a:t[^>]*>/g, '')
      .replace(/<\/a:t>/g, '')
      .replace(/<w:tab[^/]*\/>/g, '\t')
      .replace(/<w:br[^/]*\/>/g, '\n')
      .replace(/<\/w:p>/g, '\n')
      .replace(/<\/a:p>/g, '\n')
      .replace(/<[^>]+>/g, '')
  )
    .replace(/\r/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function ensureModernOfficeFile(file, modernExt, label) {
  const ext = file.name.split('.').pop()?.toLowerCase()
  if (ext === modernExt) return
  throw new Error(`Please upload a modern ${label} file (.${modernExt}). Old .${ext || 'format'} files need LibreOffice, but Velora runs fully in your browser.`)
}

async function loadOfficeZip(file) {
  try {
    return await JSZip.loadAsync(await file.arrayBuffer())
  } catch (_) {
    throw new Error('Could not read this file. Upload a valid Office document.')
  }
}

export async function docxToPdf(file, pageSize = 'a4') {
  ensureModernOfficeFile(file, 'docx', 'Word')
  const zip = await loadOfficeZip(file)
  const xml = await zip.file('word/document.xml')?.async('text')
  if (!xml) throw new Error('Invalid Word document. Upload a .docx file.')

  const text = extractPlainTextFromXml(xml)
  if (!text) throw new Error('No readable text found in this Word document.')

  const doc = await PDFDocument.create()
  const size = pageSizeFromOption(pageSize)
  const title = file.name.replace(/\.docx$/i, '')
  const LARGE_DOC_CHARS = 35_000

  if (text.length > LARGE_DOC_CHARS) {
    return drawPaginatedSingleFont(doc, text, size, { title, fontFamily: 'Noto Sans' })
  }

  return drawPaginatedUnicodeText(doc, text, size, { title })
}

export async function pptxToPdf(file) {
  ensureModernOfficeFile(file, 'pptx', 'PowerPoint')
  const zip = await loadOfficeZip(file)
  const slidePaths = Object.keys(zip.files)
    .filter(name => /^ppt\/slides\/slide\d+\.xml$/.test(name))
    .sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]))

  if (!slidePaths.length) throw new Error('Invalid PowerPoint file. Upload a .pptx file.')

  const doc = await PDFDocument.create()
  const fontCache = new Map()
  const pageSize = [792, 612]

  for (let index = 0; index < slidePaths.length; index += 1) {
    const xml = await zip.file(slidePaths[index])?.async('text')
    const text = extractPlainTextFromXml(xml) || 'No extractable text on this slide.'
    const page = doc.addPage(pageSize)

    await drawUnicodeText(page, `Slide ${index + 1}`, 40, pageSize[1] - 42, {
      pdfDoc: doc,
      fontCache,
      size: 16,
      color: rgb(0.05, 0.45, 0.35),
      bold: true,
    })

    let y = pageSize[1] - 72
    for (const line of wrapUnicodeLines(text, 105)) {
      if (y < 48) break
      if (line) {
        await drawUnicodeText(page, line.slice(0, 240), 44, y, {
          pdfDoc: doc,
          fontCache,
          size: 12,
        })
      }
      y -= 16
    }
  }

  return doc.save()
}

function tablePageSize(pageSize = 'a4') {
  return pageSizeFromOption(pageSize === 'fit' ? 'a4' : pageSize)
}

function extractCellText(cellInner, attrs, sharedStrings) {
  if (/t="inlineStr"/.test(attrs)) {
    const parts = []
    const textPattern = /<t[^>]*>([\s\S]*?)<\/t>/g
    let textMatch = textPattern.exec(cellInner)
    while (textMatch) {
      parts.push(decodeXmlEntities(textMatch[1]))
      textMatch = textPattern.exec(cellInner)
    }
    return parts.join('').trim()
  }

  const valueMatch = cellInner.match(/<v[^>]*>([\s\S]*?)<\/v>/)
  if (!valueMatch) return ''
  const rawValue = decodeXmlEntities(valueMatch[1]).trim()
  if (/t="s"/.test(attrs)) return sharedStrings[Number(rawValue)] || ''
  return rawValue
}

async function getFirstSheetXml(zip) {
  const sheetPaths = Object.keys(zip.files)
    .filter(name => /^xl\/worksheets\/sheet\d+\.xml$/i.test(name))
    .sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]))

  if (!sheetPaths.length) return null
  return zip.file(sheetPaths[0])?.async('text') ?? null
}

function parseSharedStrings(xml) {
  if (!xml) return []
  const values = []
  const pattern = /<si[\s\S]*?<\/si>/g
  let match = pattern.exec(xml)
  while (match) {
    values.push(extractPlainTextFromXml(match[0]).replace(/\n/g, ' ').trim())
    match = pattern.exec(xml)
  }
  return values
}

function columnLabel(index) {
  let label = ''
  let value = index + 1
  while (value > 0) {
    const remainder = (value - 1) % 26
    label = String.fromCharCode(65 + remainder) + label
    value = Math.floor((value - 1) / 26)
  }
  return label
}

function parseSheetRows(sheetXml, sharedStrings) {
  const rows = new Map()
  const cellPattern = /<c([^>]*)>([\s\S]*?)<\/c>/g
  let match = cellPattern.exec(sheetXml)
  while (match) {
    const attrs = match[1] || ''
    const refMatch = attrs.match(/\br="([A-Z]+)(\d+)"/i)
    if (!refMatch) {
      match = cellPattern.exec(sheetXml)
      continue
    }
    const col = refMatch[1].toUpperCase()
    const rowNum = Number(refMatch[2])
    const value = extractCellText(match[2], attrs, sharedStrings)
    if (!rows.has(rowNum)) rows.set(rowNum, new Map())
    rows.get(rowNum).set(col, value)
    match = cellPattern.exec(sheetXml)
  }

  const sortedRows = [...rows.entries()].sort((a, b) => a[0] - b[0]).slice(0, 200)
  return sortedRows.map(([rowNum, cells]) => {
    const maxColIndex = Math.max(
      0,
      ...[...cells.keys()].map(label => {
        let index = 0
        for (let i = 0; i < label.length; i += 1) {
          index = index * 26 + (label.charCodeAt(i) - 64)
        }
        return index - 1
      }),
    )
    const values = []
    for (let i = 0; i <= Math.min(maxColIndex, 12); i += 1) {
      values.push(cells.get(columnLabel(i)) || '')
    }
    while (values.length && !values[values.length - 1]) values.pop()
    return values
  }).filter(row => row.some(Boolean))
}

export async function xlsxToPdf(file, pageSize = 'a4') {
  ensureModernOfficeFile(file, 'xlsx', 'Excel')
  const zip = await loadOfficeZip(file)
  const sharedStringsXml = await zip.file('xl/sharedStrings.xml')?.async('text')
  const sheetXml = await getFirstSheetXml(zip)
  if (!sheetXml) throw new Error('Invalid Excel file. Upload a .xlsx file.')

  const sharedStrings = parseSharedStrings(sharedStringsXml)
  const rows = parseSheetRows(sheetXml, sharedStrings)
  if (!rows.length) throw new Error('No readable cells found in this spreadsheet. Try saving as .xlsx and upload again.')

  const body = rows
    .map(cells => cells.map(cell => String(cell || '').slice(0, 28)).join('  |  '))
    .join('\n')

  const doc = await PDFDocument.create()
  return drawPaginatedUnicodeText(doc, body, tablePageSize(pageSize), {
    title: file.name.replace(/\.xlsx$/i, ''),
    bodySize: 9,
    lineHeight: 14,
  })
}

export async function pdfToTextPages(file) {
  const pdfjsLib = await getPdfJs()
  const bytes = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({ data: bytes }).promise
  const pages = []
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i)
    const content = await page.getTextContent()
    pages.push(content.items.map(item => item.str).join(' ').trim())
  }
  return pages
}

export async function pdfToText(file) {
  const pages = await pdfToTextPages(file)
  return pages.map((page, index) => `Page ${index + 1}\n${page}`).join('\n\n')
}

export async function pdfToCsv(file) {
  const pages = await pdfToTextPages(file)
  const rows = ['Page,Content']
  pages.forEach((page, i) => {
    const escaped = `"${(page || '').replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`
    rows.push(`${i + 1},${escaped}`)
  })
  return rows.join('\n')
}

export async function pdfToDocx(file) {
  const pages = await pdfToTextPages(file)
  const children = pages.flatMap((page, index) => [
    new Paragraph({
      children: [new TextRun({ text: `Page ${index + 1}`, bold: true })],
      spacing: { before: index === 0 ? 0 : 280, after: 120 },
    }),
    ...page.split(/\n|(?<=\.)\s+/).filter(Boolean).map(line =>
      new Paragraph({
        children: [new TextRun(line.slice(0, 900))],
        spacing: { after: 80 },
      })
    ),
  ])

  const doc = new Document({
    sections: [{
      properties: {},
      children: children.length ? children : [
        new Paragraph('No extractable text found in this PDF.'),
      ],
    }],
  })
  return Packer.toArrayBuffer(doc)
}

export async function pdfToPptx(file) {
  const pages = await pdfToTextPages(file)
  const pptx = new pptxgen()
  pptx.layout = 'LAYOUT_WIDE'
  pptx.author = 'Velora'
  pptx.subject = `Converted from ${file.name}`
  pptx.title = file.name.replace(/\.pdf$/i, '')

  const slidePages = pages.length ? pages : ['No extractable text found in this PDF.']
  slidePages.forEach((page, index) => {
    const slide = pptx.addSlide()
    slide.background = { color: 'F8FFFB' }
    slide.addText(`Page ${index + 1}`, {
      x: 0.45, y: 0.35, w: 12.4, h: 0.35,
      fontFace: 'Aptos Display', fontSize: 20, bold: true, color: '047857',
    })
    slide.addText((page || 'No extractable text found on this PDF page.').slice(0, 1800), {
      x: 0.55, y: 0.9, w: 12.1, h: 6.0,
      fontFace: 'Aptos', fontSize: 15, color: '1F2937',
      fit: 'shrink', valign: 'top',
    })
  })
  return pptx.write({ outputType: 'arraybuffer' })
}

export async function pdfToImages(file, format = 'jpeg', scale = 2, pagesMode = 'all', onProgress) {
  const pdfjsLib = await getPdfJs()
  const bytes = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({ data: bytes }).promise
  const total = pdf.numPages
  const indices = pagesMode === 'first' ? [1] : Array.from({ length: total }, (_, i) => i + 1)
  const mime = format === 'png' ? 'image/png' : 'image/jpeg'
  const ext = format === 'png' ? 'png' : 'jpg'
  const blobs = []

  for (let i = 0; i < indices.length; i++) {
    const pageNum = indices[i]
    const page = await pdf.getPage(pageNum)
    const viewport = page.getViewport({ scale })
    const canvas = document.createElement('canvas')
    canvas.width = viewport.width
    canvas.height = viewport.height
    await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise
    const blob = await new Promise(resolve => canvas.toBlob(resolve, mime, 0.92))
    blobs.push({ blob, name: `page-${pageNum}.${ext}`, pageNum })
    onProgress?.({ current: i + 1, total: indices.length, label: `Rendering page ${pageNum}` })
  }

  if (blobs.length === 1) {
    return { bytes: await blobs[0].blob.arrayBuffer(), filename: `${file.name.replace(/\.pdf$/i, '')}.${ext}`, mime, multiple: false }
  }

  const zip = new JSZip()
  blobs.forEach(({ blob, name }) => zip.file(name, blob))
  const zipBytes = await zip.generateAsync({ type: 'arraybuffer' })
  return {
    bytes: zipBytes,
    filename: `${file.name.replace(/\.pdf$/i, '')}-images.zip`,
    mime: 'application/zip',
    multiple: true,
    count: blobs.length,
  }
}

export function downloadBytes(bytes, filename, mime) {
  const blob = bytes instanceof Blob ? bytes : new Blob([bytes], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return blob.size
}

export async function runBrowserConversion(id, files, options = {}, onProgress) {
  const skipDownload = Boolean(options.skipDownload)
  onProgress?.({ step: 'reading', percent: 15, label: 'Reading file…' })
  let bytes
  let filename
  let mime = 'application/pdf'

  switch (id) {
    case 'img2pdf': {
      const imgOpts = {
        pageSize: options.pageSize,
        orientation: options.orientation,
        margin: options.margin,
      }
      if (options.mergeImages && files.length > 1) {
        onProgress?.({ step: 'converting', percent: 40, label: `Combining ${files.length} images…` })
        bytes = await multiImagesToPDF(files, imgOpts)
        filename = 'combined.pdf'
      } else {
        onProgress?.({ step: 'converting', percent: 45, label: 'Building PDF…' })
        bytes = await imageToPDF(files[0], imgOpts)
        filename = files[0].name.replace(/\.\w+$/, '.pdf')
      }
      break
    }
    case 'imgs2pdf':
      onProgress?.({ step: 'converting', percent: 40, label: `Combining ${files.length} images…` })
      bytes = await multiImagesToPDF(files, {
        pageSize: options.pageSize,
        orientation: options.orientation,
        margin: options.margin,
      })
      filename = 'combined.pdf'
      break
    case 'csv2pdf':
      bytes = await csvToPDF(files[0], options.pageSize)
      filename = files[0].name.replace(/\.csv$/i, '.pdf')
      break
    case 'html2pdf':
      bytes = await htmlToPDF(files[0])
      filename = files[0].name.replace(/\.html?$/i, '.pdf')
      break
    case 'pdf2excel':
      onProgress?.({ step: 'converting', percent: 55, label: 'Exporting spreadsheet (CSV)…' })
      bytes = new TextEncoder().encode(await pdfToCsv(files[0]))
      filename = files[0].name.replace(/\.pdf$/i, '.csv')
      mime = 'text/csv'
      break
    case 'pdf2word':
      onProgress?.({ step: 'converting', percent: 35, label: 'Preparing Word export…' })
      {
        const wordResult = await pdfToWordWithOcr(files[0], { onProgress })
        bytes = wordResult.bytes
        filename = wordResult.filename
        mime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        onProgress?.({
          step: 'converting',
          percent: 90,
          label: wordResult.usedOcr ? 'OCR conversion complete' : 'Word document ready',
        })
      }
      break
    case 'pdf2ppt':
      onProgress?.({ step: 'converting', percent: 55, label: 'Building PowerPoint…' })
      bytes = await pdfToPptx(files[0])
      filename = files[0].name.replace(/\.pdf$/i, '.pptx')
      mime = 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
      break
    case 'pdf2jpg':
    case 'pdf2png': {
      const fmt = id === 'pdf2png' ? 'png' : 'jpeg'
      const result = await pdfToImages(files[0], fmt, options.imageScale || 2, options.pagesMode || 'all', onProgress)
      bytes = result.bytes
      filename = result.filename
      mime = result.mime
      onProgress?.({ step: 'done', percent: 95, label: result.multiple ? `${result.count} images packaged` : 'Image ready' })
      break
    }
    case 'word2pdf':
      onProgress?.({ step: 'converting', percent: 55, label: 'Converting Word to PDF…' })
      bytes = await docxToPdf(files[0], options.pageSize)
      filename = files[0].name.replace(/\.docx$/i, '.pdf')
      break
    case 'ppt2pdf':
      onProgress?.({ step: 'converting', percent: 55, label: 'Converting PowerPoint to PDF…' })
      bytes = await pptxToPdf(files[0])
      filename = files[0].name.replace(/\.pptx$/i, '.pdf')
      break
    case 'excel2pdf':
      onProgress?.({ step: 'reading', percent: 30, label: 'Reading spreadsheet…' })
      onProgress?.({ step: 'converting', percent: 55, label: 'Converting Excel to PDF…' })
      bytes = await xlsxToPdf(files[0], options.pageSize)
      filename = files[0].name.replace(/\.xlsx$/i, '.pdf')
      break
    default:
      throw new Error('Unsupported browser conversion')
  }

  onProgress?.({ step: 'download', percent: 100, label: skipDownload ? 'Ready to download…' : 'Downloading…' })
  const outputBlob = bytes instanceof Blob ? bytes : new Blob([bytes], { type: mime })
  const size = skipDownload ? outputBlob.size : downloadBytes(bytes, filename, mime)
  return {
    filename,
    size,
    mime,
    bytes: outputBlob,
  }
}

const BACKEND_OFFICE_ENDPOINTS = {
  word2pdf: '/convert/word-to-pdf',
  ppt2pdf: '/convert/ppt-to-pdf',
  excel2pdf: '/convert/excel-to-pdf',
}

const LARGE_OFFICE_FILE_BYTES = 400 * 1024

let libreOfficeAvailableCache = null

async function isLibreOfficeAvailable(api) {
  if (!api) return false
  if (libreOfficeAvailableCache !== null) return libreOfficeAvailableCache
  try {
    const res = await api.get('/convert/status', { timeout: 10000 })
    libreOfficeAvailableCache = res.data?.available === true
  } catch (_) {
    libreOfficeAvailableCache = false
  }
  return libreOfficeAvailableCache
}

function shouldPreferBackendOffice(id, files) {
  if (!BACKEND_OFFICE_ENDPOINTS[id]) return false
  const file = files[0]
  return Boolean(file && file.size >= LARGE_OFFICE_FILE_BYTES)
}

export async function runConversion(id, files, options = {}, onProgress, api) {
  const endpoint = BACKEND_OFFICE_ENDPOINTS[id]
  const preferBackend = shouldPreferBackendOffice(id, files)

  if (endpoint && api) {
    const shouldTryBackend = preferBackend || await isLibreOfficeAvailable(api)
    if (shouldTryBackend) {
      try {
        onProgress?.({ step: 'uploading', percent: 18, label: 'Using server converter (LibreOffice)…' })
        const result = await runBackendConversion(api, endpoint, files[0], onProgress, { skipDownload: true })
        return { ...result, engine: 'libreoffice' }
      } catch (err) {
        if (!preferBackend) {
          // LibreOffice optional — fall back to browser.
        } else {
          onProgress?.({
            step: 'converting',
            percent: 42,
            label: 'Server converter unavailable — finishing in browser…',
          })
        }
      }
    }
  }

  const result = await runBrowserConversion(id, files, { ...options, skipDownload: true }, onProgress)
  return { ...result, engine: 'browser' }
}

export async function runBackendConversion(api, endpoint, file, onProgress, options = {}) {
  const skipDownload = Boolean(options.skipDownload)
  onProgress?.({ step: 'uploading', percent: 20, label: 'Uploading to converter…' })
  const formData = new FormData()
  formData.append('file', file)

  onProgress?.({ step: 'converting', percent: 55, label: 'LibreOffice processing…' })

  try {
    const response = await api.post(endpoint, formData, {
      responseType: 'blob',
      timeout: 300000,
      onUploadProgress: (e) => {
        if (e.total) {
          const pct = Math.round((e.loaded / e.total) * 30) + 15
          onProgress?.({ step: 'uploading', percent: pct, label: 'Uploading file…' })
        }
      },
    })

    onProgress?.({ step: 'download', percent: 95, label: 'Preparing download…' })
    const blob = response.data

    const ext = endpoint.includes('pdf-to-word') ? '.docx'
      : endpoint.includes('pdf-to-ppt') ? '.pptx'
        : endpoint.includes('pdf-to-excel') ? '.xlsx'
          : '.pdf'
    const filename = file.name.replace(/\.\w+$/, ext)
    const mime = blob.type || 'application/octet-stream'
  const size = skipDownload ? blob.size : downloadBytes(blob, filename, mime)
    onProgress?.({ step: 'done', percent: 100, label: 'Complete!' })
    return { filename, size, mime, bytes: blob }
  } catch (err) {
    if (err.response?.status === 422 && err.response?.data instanceof Blob) {
      try {
        const parsed = JSON.parse(await err.response.data.text())
        if (parsed.code === 'USE_BROWSER' || parsed.fallback === 'browser') {
          const error = new Error(parsed.message || 'Use browser converter')
          error.code = 'USE_BROWSER'
          throw error
        }
      } catch (parseErr) {
        if (parseErr.code === 'USE_BROWSER') throw parseErr
      }
    }
    if (err.response?.data?.code === 'USE_BROWSER') {
      const error = new Error(err.response.data.message || 'Use browser converter')
      error.code = 'USE_BROWSER'
      throw error
    }
    throw err
  }
}
