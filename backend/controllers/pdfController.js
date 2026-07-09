import { PDFDocument, degrees, rgb, StandardFonts } from 'pdf-lib'
import { readFileSync, unlinkSync, existsSync } from 'fs'
import db from '../db/database.js'
import { logDocumentActivity } from '../utils/activityLogger.js'
import { sanitizeUserMessage } from '../utils/userMessage.js'

function readUpload(file) {
  if (!file?.path) throw new Error('No file uploaded')
  return readFileSync(file.path)
}

function cleanup(file) {
  if (file?.path && existsSync(file.path)) {
    try { unlinkSync(file.path) } catch (_) {}
  }
}

function sendPdf(res, bytes, filename) {
  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="${filename}"`,
  })
  res.send(Buffer.from(bytes))
}

// POST /api/pdf/merge
export async function mergePdfs(req, res) {
  const files = req.files || []
  if (files.length < 2) {
    files.forEach(cleanup)
    return res.status(400).json({ message: 'At least 2 PDF files required' })
  }

  try {
    const merged = await PDFDocument.create()
    for (const file of files) {
      const doc = await PDFDocument.load(readUpload(file))
      const pages = await merged.copyPages(doc, doc.getPageIndices())
      pages.forEach(page => merged.addPage(page))
      cleanup(file)
    }

    const bytes = await merged.save()
    if (req.userId) {
      await logDocumentActivity(req.userId, { operation: 'merge', fileCount: files.length })
    }
    sendPdf(res, bytes, 'merged.pdf')
  } catch (err) {
    files.forEach(cleanup)
    res.status(500).json({ message: sanitizeUserMessage(err.message, 'We could not merge your PDFs. Please try again.') })
  }
}

// POST /api/pdf/split
export async function splitPdf(req, res) {
  const file = req.file
  if (!file) return res.status(400).json({ message: 'PDF file required' })

  try {
    const mode = String(req.body.mode || 'all')
    const doc = await PDFDocument.load(readUpload(file))
    const total = doc.getPageCount()

    if (mode === 'pages' && req.body.pages) {
      const selected = String(req.body.pages).split(',').map(n => Number(n.trim()) - 1).filter(n => n >= 0 && n < total)
      const out = await PDFDocument.create()
      const pages = await out.copyPages(doc, selected)
      pages.forEach(p => out.addPage(p))
      const bytes = await out.save()
      cleanup(file)
      if (req.userId) await logDocumentActivity(req.userId, { operation: 'split' })
      return sendPdf(res, bytes, 'split.pdf')
    }

    // default: return first page only when single split requested
    const out = await PDFDocument.create()
    const [page] = await out.copyPages(doc, [0])
    out.addPage(page)
    const bytes = await out.save()
    cleanup(file)
    if (req.userId) await logDocumentActivity(req.userId, { operation: 'split' })
    sendPdf(res, bytes, 'split.pdf')
  } catch (err) {
    cleanup(file)
    res.status(500).json({ message: sanitizeUserMessage(err.message, 'We could not split your PDF. Please try again.') })
  }
}

// POST /api/pdf/watermark
export async function addWatermark(req, res) {
  const file = req.file
  const text = String(req.body.text || 'CONFIDENTIAL').trim()
  if (!file) return res.status(400).json({ message: 'PDF file required' })

  try {
    const doc = await PDFDocument.load(readUpload(file))
    const font = await doc.embedFont(StandardFonts.HelveticaBold)
    const pages = doc.getPages()

    for (const page of pages) {
      const { width, height } = page.getSize()
      page.drawText(text, {
        x: width * 0.2,
        y: height * 0.5,
        size: 48,
        font,
        color: rgb(0.7, 0.7, 0.7),
        opacity: 0.35,
        rotate: degrees(-30),
      })
    }

    const bytes = await doc.save()
    cleanup(file)
    if (req.userId) await logDocumentActivity(req.userId, { operation: 'watermark' })
    sendPdf(res, bytes, 'watermarked.pdf')
  } catch (err) {
    cleanup(file)
    res.status(500).json({ message: sanitizeUserMessage(err.message, 'We could not add a watermark. Please try again.') })
  }
}

// POST /api/pdf/rotate
export async function rotatePdf(req, res) {
  const file = req.file
  const angle = Number(req.body.angle || 90)
  if (!file) return res.status(400).json({ message: 'PDF file required' })

  try {
    const doc = await PDFDocument.load(readUpload(file))
    doc.getPages().forEach(page => page.setRotation(degrees(angle)))
    const bytes = await doc.save()
    cleanup(file)
    if (req.userId) await logDocumentActivity(req.userId, { operation: 'rotate' })
    sendPdf(res, bytes, 'rotated.pdf')
  } catch (err) {
    cleanup(file)
    res.status(500).json({ message: sanitizeUserMessage(err.message, 'We could not rotate your PDF. Please try again.') })
  }
}

// POST /api/pdf/compress
export async function compressPdf(req, res) {
  const file = req.file
  if (!file) return res.status(400).json({ message: 'PDF file required' })

  try {
    const doc = await PDFDocument.load(readUpload(file))
    const bytes = await doc.save({ useObjectStreams: true })
    cleanup(file)
    if (req.userId) await logDocumentActivity(req.userId, { operation: 'compress' })
    sendPdf(res, bytes, 'compressed.pdf')
  } catch (err) {
    cleanup(file)
    res.status(500).json({ message: sanitizeUserMessage(err.message, 'We could not compress your PDF. Please try again.') })
  }
}

// POST /api/pdf/pagenumbers
export async function addPageNumbers(req, res) {
  const file = req.file
  if (!file) return res.status(400).json({ message: 'PDF file required' })

  try {
    const doc = await PDFDocument.load(readUpload(file))
    const font = await doc.embedFont(StandardFonts.Helvetica)
    const pages = doc.getPages()

    pages.forEach((page, index) => {
      const { width } = page.getSize()
      const label = `${index + 1} / ${pages.length}`
      page.drawText(label, {
        x: width / 2 - font.widthOfTextAtSize(label, 10) / 2,
        y: 24,
        size: 10,
        font,
        color: rgb(0.2, 0.2, 0.2),
      })
    })

    const bytes = await doc.save()
    cleanup(file)
    if (req.userId) await logDocumentActivity(req.userId, { operation: 'pagenumbers' })
    sendPdf(res, bytes, 'numbered.pdf')
  } catch (err) {
    cleanup(file)
    res.status(500).json({ message: sanitizeUserMessage(err.message, 'We could not add page numbers. Please try again.') })
  }
}

// GET /api/pdf/history
export async function getHistory(req, res) {
  try {
    const docs = await db.documents.listByUser(req.userId, 50)
    res.json({ documents: docs })
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch history' })
  }
}

// POST /api/pdf/log
export async function logClientActivity(req, res) {
  try {
    const { operation, fileCount, metadata } = req.body
    if (!operation) {
      return res.status(400).json({ message: 'Operation is required' })
    }

    const doc = await logDocumentActivity(req.userId, {
      operation,
      fileCount,
      metadata,
    })

    if (!doc) {
      return res.status(400).json({ message: 'Invalid or unsupported operation' })
    }

    res.status(201).json({ message: 'Activity logged', document: doc })
  } catch (err) {
    console.error('Log activity error:', err)
    res.status(500).json({ message: 'Failed to log activity' })
  }
}
