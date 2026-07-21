import { useState, useCallback, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useDropzone } from 'react-dropzone'
import { motion, AnimatePresence } from 'framer-motion'
import { useDispatch, useSelector } from 'react-redux'
import { recordPdfActivity, loadPdfHistory } from '../redux/slices/pdfSlice.js'
import DashboardLayout from '../components/layout/DashboardLayout.jsx'
import SignatureModal from '../components/tools/SignatureModal.jsx'
import PageNumberPreviewPanel from '../components/tools/PageNumberPreviewPanel.jsx'
import { applySignatureToPdf } from '../utils/signaturePdf.js'
import useAuthPrompt from '../hooks/useAuthPrompt.jsx'
import { isLoggedInSession, isDemoUser } from '../utils/authSession.js'
import {
  unlockPdfClient,
  protectPdfClient,
  redactPdfClient,
  comparePdfsClient,
} from '../utils/pdfSecurity.js'
import {
  GitMerge, Scissors, Archive, Stamp, PenLine, RotateCw,
  MoveVertical, Trash2, Hash, Upload, X, FileText,
  Download, Loader2, CheckCircle2, AlertCircle, ChevronDown, ChevronUp, Settings2,
  Unlock, Shield, EyeOff, GitCompare,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { getUserErrorMessage } from '../utils/userError.js'
import { PDFDocument, degrees, StandardFonts, rgb } from 'pdf-lib'

const toolGroups = [
  {
    title: 'Optimize & Edit',
    tools: [
      { id: 'merge', icon: GitMerge, label: 'Merge PDFs', desc: 'Combine multiple PDFs into one', multi: true },
      { id: 'split', icon: Scissors, label: 'Split PDF', desc: 'Split by pages, ranges, or file size', multi: false },
      { id: 'compress', icon: Archive, label: 'Compress PDF', desc: 'Reduce file size with quality control', multi: false },
      { id: 'watermark', icon: Stamp, label: 'Add Watermark', desc: 'Custom text watermarks with full control', multi: false },
      { id: 'rotate', icon: RotateCw, label: 'Rotate Pages', desc: 'Fix page orientation', multi: false },
      { id: 'reorder', icon: MoveVertical, label: 'Reorder Pages', desc: 'Rearrange PDF pages', multi: false },
      { id: 'delete', icon: Trash2, label: 'Delete Pages', desc: 'Remove specific pages', multi: false },
      { id: 'pagenums', icon: Hash, label: 'Page Numbers', desc: 'Add numbering to pages', multi: false },
    ],
  },
  {
    title: 'PDF Security',
    tools: [
      { id: 'unlock', icon: Unlock, label: 'Unlock PDF', desc: 'Remove password protection with the correct password', multi: false },
      { id: 'protect', icon: Shield, label: 'Protect PDF', desc: 'Add password protection to your PDF', multi: false },
      { id: 'sign', icon: PenLine, label: 'Sign PDF', desc: 'Sign your PDFs digitally', multi: false },
      { id: 'redact', icon: EyeOff, label: 'Redact PDF', desc: 'Auto-remove emails, phone numbers, card numbers, and custom text', multi: false },
      { id: 'compare', icon: GitCompare, label: 'Compare PDF', desc: 'Compare two PDFs page by page', multi: 'dual' },
    ],
  },
]

const tools = toolGroups.flatMap(group => group.tools)

const SPLIT_MODES = [
  { id: 'all', label: 'All Pages', desc: 'One PDF per page' },
  { id: 'pages', label: 'Pages', desc: 'Extract specific pages' },
  { id: 'ranges', label: 'Ranges', desc: 'Split by page ranges' },
  { id: 'size', label: 'By Size', desc: 'Split when file exceeds limit' },
]

const WATERMARK_POSITIONS = [
  { id: 'center', label: 'Center' },
  { id: 'diagonal', label: 'Diagonal' },
  { id: 'top-left', label: 'Top Left' },
  { id: 'top-right', label: 'Top Right' },
  { id: 'bottom-left', label: 'Bottom Left' },
  { id: 'bottom-right', label: 'Bottom Right' },
]

const COMPRESS_LEVELS = [
  { id: 'low', label: 'Light', desc: 'Best quality' },
  { id: 'medium', label: 'Balanced', desc: 'Recommended' },
  { id: 'high', label: 'Maximum', desc: 'Smallest file' },
]

const PAGE_NUM_POSITIONS = [
  { id: 'top-left', row: 0, col: 0 },
  { id: 'top-center', row: 0, col: 1 },
  { id: 'top-right', row: 0, col: 2 },
  { id: 'middle-left', row: 1, col: 0 },
  { id: 'center', row: 1, col: 1 },
  { id: 'middle-right', row: 1, col: 2 },
  { id: 'bottom-left', row: 2, col: 0 },
  { id: 'bottom-center', row: 2, col: 1 },
  { id: 'bottom-right', row: 2, col: 2 },
]

const PAGE_NUM_MARGINS = {
  recommended: 36,
  small: 20,
  big: 60,
}

const PAGE_NUM_TEXT_FORMATS = [
  { id: 'number', label: 'Insert only page number (recommended)' },
  { id: 'page-of', label: 'Page number / total pages' },
  { id: 'page-x', label: 'Page X' },
  { id: 'page-x-of-y', label: 'Page X of Y' },
]

const PAGE_NUM_FONT_SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24]

function getPageNumStandardFont(fontFamily, bold, italic) {
  if (fontFamily === 'Times') {
    if (bold && italic) return StandardFonts.TimesRomanBoldItalic
    if (bold) return StandardFonts.TimesRomanBold
    if (italic) return StandardFonts.TimesRomanItalic
    return StandardFonts.TimesRoman
  }
  if (fontFamily === 'Courier') {
    if (bold && italic) return StandardFonts.CourierBoldOblique
    if (bold) return StandardFonts.CourierBold
    if (italic) return StandardFonts.CourierOblique
    return StandardFonts.Courier
  }
  if (bold && italic) return StandardFonts.HelveticaBoldOblique
  if (bold) return StandardFonts.HelveticaBold
  if (italic) return StandardFonts.HelveticaOblique
  return StandardFonts.Helvetica
}

function resolveFacingPosition(position, pageNumber) {
  if (pageNumber % 2 === 1) {
    if (position.endsWith('-left')) return position.replace('-left', '-right')
    if (position.endsWith('-center')) return position.replace('-center', '-right')
  } else {
    if (position.endsWith('-right')) return position.replace('-right', '-left')
    if (position.endsWith('-center')) return position.replace('-center', '-left')
  }
  return position
}

function getPageNumberCoords(width, height, position, margin, textWidth, fontSize) {
  const inset = margin
  const textHeight = fontSize
  const coords = {
    'top-left': { x: inset, y: height - inset - textHeight },
    'top-center': { x: width / 2 - textWidth / 2, y: height - inset - textHeight },
    'top-right': { x: width - textWidth - inset, y: height - inset - textHeight },
    'middle-left': { x: inset, y: height / 2 - textHeight / 2 },
    'center': { x: width / 2 - textWidth / 2, y: height / 2 - textHeight / 2 },
    'middle-right': { x: width - textWidth - inset, y: height / 2 - textHeight / 2 },
    'bottom-left': { x: inset, y: inset },
    'bottom-center': { x: width / 2 - textWidth / 2, y: inset },
    'bottom-right': { x: width - textWidth - inset, y: inset },
  }
  return coords[position] || coords['bottom-center']
}

function buildPageNumberLabel(displayNumber, totalPages, format) {
  switch (format) {
    case 'page-of':
      return `${displayNumber} / ${totalPages}`
    case 'page-x':
      return `Page ${displayNumber}`
    case 'page-x-of-y':
      return `Page ${displayNumber} of ${totalPages}`
    default:
      return `${displayNumber}`
  }
}

function formatBytes(bytes) {
  const b = Math.max(0, Number(bytes) || 0)
  if (b >= 1024 * 1024) {
    return {
      primary: `${(b / (1024 * 1024)).toFixed(2)} MB`,
      secondary: `${(b / 1024).toFixed(1)} KB`,
      raw: b,
    }
  }
  return {
    primary: `${(b / 1024).toFixed(2)} KB`,
    secondary: `${b.toLocaleString()} bytes`,
    raw: b,
  }
}

function parsePageList(input, totalPages) {
  return [...new Set(
    String(input || '')
      .split(',')
      .map(s => Number(s.trim()))
      .filter(n => Number.isInteger(n) && n >= 1 && n <= totalPages)
  )].sort((a, b) => a - b)
}

function parsePageRanges(input, totalPages) {
  const ranges = []
  for (const part of String(input || '').split(',')) {
    const trimmed = part.trim()
    if (!trimmed) continue
    if (trimmed.includes('-')) {
      const [a, b] = trimmed.split('-').map(s => Number(s.trim()))
      if (!Number.isInteger(a) || !Number.isInteger(b)) continue
      const start = Math.min(a, b)
      const end = Math.max(a, b)
      const pages = []
      for (let p = start; p <= end; p++) {
        if (p >= 1 && p <= totalPages) pages.push(p)
      }
      if (pages.length) ranges.push(pages)
    } else {
      const p = Number(trimmed)
      if (Number.isInteger(p) && p >= 1 && p <= totalPages) ranges.push([p])
    }
  }
  return ranges
}

function resolveTargetPages(pagesInput, totalPages) {
  const trimmed = String(pagesInput || '').trim().toLowerCase()
  if (!trimmed || trimmed === 'all') {
    return Array.from({ length: totalPages }, (_, i) => i + 1)
  }
  if (trimmed.includes('-')) {
    return [...new Set(parsePageRanges(pagesInput, totalPages).flat())].sort((a, b) => a - b)
  }
  return parsePageList(pagesInput, totalPages)
}

function FileDropzone({ onFiles, multiple = true, accept = { 'application/pdf': ['.pdf'] } }) {
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: onFiles, multiple, accept,
  })
  return (
    <div {...getRootProps()} className={`drop-zone ${isDragActive ? 'active' : ''}`}>
      <input {...getInputProps()} />
      <div className="flex flex-col items-center gap-3">
        <div className="w-14 h-14 rounded-2xl bg-emerald-50 flex items-center justify-center border border-emerald-200">
          <Upload size={24} className="text-emerald-500" />
        </div>
        <div>
          <p className="font-semibold text-gray-700 text-sm">{isDragActive ? 'Drop files here!' : 'Drag & drop PDF files'}</p>
          <p className="text-xs text-gray-400 mt-1">or <span className="text-emerald-600 font-semibold cursor-pointer hover:underline">browse files</span></p>
        </div>
        <p className="text-xs text-gray-400">PDF files supported · Max 50MB each</p>
      </div>
    </div>
  )
}

function FileList({ files, onRemove }) {
  if (!files.length) return null
  return (
    <div className="space-y-2 mt-4">
      {files.map((f, i) => {
        const size = formatBytes(f.size)
        return (
          <motion.div key={i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
            className="flex items-center gap-3 px-4 py-3 bg-white rounded-xl border border-gray-100 shadow-sm">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center">
              <FileText size={14} className="text-emerald-600" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-800 truncate">{f.name}</p>
              <p className="text-xs text-gray-400">{size.primary} · {size.secondary}</p>
            </div>
            <button onClick={() => onRemove(i)} className="modal-close-btn h-9 w-9 shrink-0">
              <X size={16} strokeWidth={3} />
            </button>
          </motion.div>
        )
      })}
    </div>
  )
}

function OptionSection({ title, children, defaultOpen = true }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="mb-4 rounded-xl border border-gray-100 bg-gray-50/80 overflow-hidden">
      <button type="button" onClick={() => setOpen(v => !v)}
        className="flex w-full items-center justify-between px-4 py-3 text-left">
        <span className="flex items-center gap-2 text-sm font-semibold text-gray-800">
          <Settings2 size={14} className="text-emerald-600" />
          {title}
        </span>
        {open ? <ChevronUp size={16} className="text-gray-400" /> : <ChevronDown size={16} className="text-gray-400" />}
      </button>
      {open && <div className="px-4 pb-4 space-y-3 border-t border-gray-100 pt-3">{children}</div>}
    </div>
  )
}

async function mergePdfsClient(files) {
  const merged = await PDFDocument.create()
  for (const file of files) {
    const buf = await file.arrayBuffer()
    const doc = await PDFDocument.load(buf)
    const pages = await merged.copyPages(doc, doc.getPageIndices())
    pages.forEach(p => merged.addPage(p))
  }
  return new Blob([await merged.save()], { type: 'application/pdf' })
}

async function rotatePdfClient(file, angle = 90) {
  const doc = await PDFDocument.load(await file.arrayBuffer())
  doc.getPages().forEach(p => p.setRotation(degrees(p.getRotation().angle + angle)))
  return new Blob([await doc.save()], { type: 'application/pdf' })
}

async function addWatermarkClient(file, options) {
  const {
    text,
    fontSize = 40,
    bold = false,
    italic = false,
    position = 'diagonal',
    opacity = 0.25,
    rotation = 45,
    pagesInput = 'all',
    color = '#22c55e',
  } = options

  const doc = await PDFDocument.load(await file.arrayBuffer())
  const total = doc.getPageCount()
  const targetPages = resolveTargetPages(pagesInput, total)
  if (!targetPages.length) throw new Error('No valid pages selected for watermark')

  const font = await doc.embedFont(
    bold && italic ? StandardFonts.HelveticaBoldOblique
      : bold ? StandardFonts.HelveticaBold
        : italic ? StandardFonts.HelveticaOblique
          : StandardFonts.Helvetica
  )

  const r = parseInt(color.slice(1, 3), 16) / 255
  const g = parseInt(color.slice(3, 5), 16) / 255
  const b = parseInt(color.slice(5, 7), 16) / 255
  const textWidth = font.widthOfTextAtSize(text, fontSize)

  targetPages.forEach(pageNum => {
    const page = doc.getPage(pageNum - 1)
    const { width, height } = page.getSize()
    let x = width / 2 - textWidth / 2
    let y = height / 2
    let rotate = degrees(rotation)

    if (position === 'diagonal') {
      rotate = degrees(rotation || 45)
    } else if (position === 'top-left') {
      x = 48; y = height - 72; rotate = degrees(rotation)
    } else if (position === 'top-right') {
      x = width - textWidth - 48; y = height - 72; rotate = degrees(rotation)
    } else if (position === 'bottom-left') {
      x = 48; y = 72; rotate = degrees(rotation)
    } else if (position === 'bottom-right') {
      x = width - textWidth - 48; y = 72; rotate = degrees(rotation)
    } else {
      rotate = degrees(rotation)
    }

    page.drawText(text, {
      x, y, size: fontSize, font,
      color: rgb(r, g, b),
      opacity: Math.min(1, Math.max(0.05, opacity)),
      rotate,
    })
  })

  return new Blob([await doc.save()], { type: 'application/pdf' })
}

async function addPageNumbersClient(file, options = {}) {
  const {
    pageMode = 'single',
    position = 'bottom-right',
    margin = 'recommended',
    firstNumber = 1,
    fromPage = 1,
    toPage,
    textFormat = 'number',
    fontFamily = 'Helvetica',
    fontSize = 10,
    bold = false,
    italic = false,
    underline = false,
    color = '#333333',
  } = options

  const doc = await PDFDocument.load(await file.arrayBuffer())
  const totalPages = doc.getPageCount()
  const rangeStart = Math.max(1, Math.min(Number(fromPage) || 1, totalPages))
  const rangeEnd = Math.max(rangeStart, Math.min(Number(toPage) || totalPages, totalPages))
  const marginPt = PAGE_NUM_MARGINS[margin] ?? PAGE_NUM_MARGINS.recommended
  const startNum = Math.max(1, Number(firstNumber) || 1)

  const font = await doc.embedFont(getPageNumStandardFont(fontFamily, bold, italic))
  const r = parseInt(color.slice(1, 3), 16) / 255
  const g = parseInt(color.slice(3, 5), 16) / 255
  const b = parseInt(color.slice(5, 7), 16) / 255
  const textColor = rgb(r, g, b)

  let displayCounter = startNum
  for (let pageNum = rangeStart; pageNum <= rangeEnd; pageNum += 1) {
    const page = doc.getPage(pageNum - 1)
    const { width, height } = page.getSize()
    const label = buildPageNumberLabel(displayCounter, totalPages, textFormat)
    const textWidth = font.widthOfTextAtSize(label, fontSize)
    const effectivePosition = pageMode === 'facing'
      ? resolveFacingPosition(position, pageNum)
      : position
    const { x, y } = getPageNumberCoords(width, height, effectivePosition, marginPt, textWidth, fontSize)

    page.drawText(label, {
      x,
      y,
      size: fontSize,
      font,
      color: textColor,
    })

    if (underline) {
      page.drawLine({
        start: { x, y: y - 1 },
        end: { x: x + textWidth, y: y - 1 },
        thickness: 0.75,
        color: textColor,
      })
    }

    displayCounter += 1
  }

  return new Blob([await doc.save()], { type: 'application/pdf' })
}

async function deletePagesClient(file, pagesToDelete) {
  const doc = await PDFDocument.load(await file.arrayBuffer())
  const totalPages = doc.getPageCount()
  const uniqueSorted = [...new Set(pagesToDelete)].filter(p => p >= 1 && p <= totalPages).sort((a, b) => b - a)
  if (!uniqueSorted.length) throw new Error('No valid page numbers to delete')
  if (uniqueSorted.length >= totalPages) throw new Error('Cannot delete all pages from PDF')
  uniqueSorted.forEach(pageNum => doc.removePage(pageNum - 1))
  return {
    blob: new Blob([await doc.save()], { type: 'application/pdf' }),
    deletedPages: [...uniqueSorted].sort((a, b) => a - b),
  }
}

async function reorderPagesClient(file, orderInput) {
  const order = orderInput.split(',').map(s => Number(s.trim())).filter(n => Number.isInteger(n))
  const src = await PDFDocument.load(await file.arrayBuffer())
  const total = src.getPageCount()
  if (!order.length) throw new Error('Enter a valid page order')
  if (order.some(n => n < 1 || n > total)) throw new Error(`Page numbers must be between 1 and ${total}`)
  if (new Set(order).size !== order.length) throw new Error('Page order cannot contain duplicates')
  if (order.length !== total) throw new Error(`Include all ${total} pages in the order`)
  const newDoc = await PDFDocument.create()
  const copied = await newDoc.copyPages(src, order.map(n => n - 1))
  copied.forEach(page => newDoc.addPage(page))
  return { blob: new Blob([await newDoc.save()], { type: 'application/pdf' }), order }
}

async function buildPdfFromPages(srcDoc, pageIndices) {
  const newDoc = await PDFDocument.create()
  const copied = await newDoc.copyPages(srcDoc, pageIndices)
  copied.forEach(page => newDoc.addPage(page))
  const bytes = await newDoc.save()
  return { blob: new Blob([bytes], { type: 'application/pdf' }), bytes: bytes.byteLength }
}

async function splitPdfClient(file, mode, options = {}) {
  const srcDoc = await PDFDocument.load(await file.arrayBuffer())
  const total = srcDoc.getPageCount()
  const results = []

  if (mode === 'all') {
    for (let i = 0; i < total; i++) {
      const { blob } = await buildPdfFromPages(srcDoc, [i])
      results.push({ blob, label: `page_${i + 1}.pdf`, pages: [i + 1] })
    }
    return results
  }

  if (mode === 'pages') {
    const pages = parsePageList(options.pagesInput, total)
    if (!pages.length) throw new Error('Enter valid page numbers (e.g. 1,3,5)')
    for (const pageNum of pages) {
      const { blob } = await buildPdfFromPages(srcDoc, [pageNum - 1])
      results.push({ blob, label: `page_${pageNum}.pdf`, pages: [pageNum] })
    }
    return results
  }

  if (mode === 'ranges') {
    const ranges = parsePageRanges(options.rangesInput, total)
    if (!ranges.length) throw new Error('Enter valid ranges (e.g. 1-3, 5-7)')
    const built = []
    for (const range of ranges) {
      const { blob } = await buildPdfFromPages(srcDoc, range.map(p => p - 1))
      built.push({
        blob,
        label: `pages_${range[0]}-${range[range.length - 1]}.pdf`,
        pages: range,
      })
    }
    return built
  }

  if (mode === 'size') {
    const limitBytes = Math.max(1, Number(options.sizeLimit) || 1) * (
      options.sizeUnit === 'KB' ? 1024 : 1024 * 1024
    )
    let current = []
    let part = 1

    for (let i = 0; i < total; i++) {
      const trial = [...current, i]
      const { bytes } = await buildPdfFromPages(srcDoc, trial)
      if (bytes > limitBytes && current.length) {
        const saved = await buildPdfFromPages(srcDoc, current)
        results.push({
          blob: saved.blob,
          label: `part_${part}.pdf`,
          pages: current.map(p => p + 1),
          size: saved.bytes,
        })
        part += 1
        current = [i]
      } else {
        current = trial
      }
    }
    if (current.length) {
      const saved = await buildPdfFromPages(srcDoc, current)
      results.push({
        blob: saved.blob,
        label: `part_${part}.pdf`,
        pages: current.map(p => p + 1),
        size: saved.bytes,
      })
    }
    return results
  }

  throw new Error('Invalid split mode')
}

async function compressPdfClient(file, level = 'medium') {
  const buf = await file.arrayBuffer()
  const originalBytes = buf.byteLength
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true })

  const saveOptions = level === 'high'
    ? { useObjectStreams: true, addDefaultPage: false }
    : level === 'low'
      ? { useObjectStreams: false }
      : { useObjectStreams: true }

  const compBytes = await doc.save(saveOptions)
  return {
    blob: new Blob([compBytes], { type: 'application/pdf' }),
    originalBytes,
    compressedBytes: compBytes.byteLength,
    savedBytes: Math.max(originalBytes - compBytes.byteLength, 0),
    savedPercent: originalBytes ? ((originalBytes - compBytes.byteLength) / originalBytes) * 100 : 0,
    level,
  }
}

function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function PdfToolsPage() {
  const [searchParams] = useSearchParams()
  const [activeTool, setActiveTool] = useState(searchParams.get('tool') || 'merge')
  const [files, setFiles] = useState([])
  const [processing, setProcessing] = useState(false)
  const [done, setDone] = useState(false)
  const [splitMode, setSplitMode] = useState('all')
  const [splitPagesInput, setSplitPagesInput] = useState('')
  const [splitRangesInput, setSplitRangesInput] = useState('')
  const [splitSizeLimit, setSplitSizeLimit] = useState('2')
  const [splitSizeUnit, setSplitSizeUnit] = useState('MB')
  const [splitResult, setSplitResult] = useState(null)
  const [watermarkText, setWatermarkText] = useState('CONFIDENTIAL')
  const [watermarkFontSize, setWatermarkFontSize] = useState(40)
  const [watermarkBold, setWatermarkBold] = useState(true)
  const [watermarkItalic, setWatermarkItalic] = useState(false)
  const [watermarkPosition, setWatermarkPosition] = useState('diagonal')
  const [watermarkOpacity, setWatermarkOpacity] = useState(25)
  const [watermarkRotation, setWatermarkRotation] = useState(45)
  const [watermarkPages, setWatermarkPages] = useState('all')
  const [watermarkColor, setWatermarkColor] = useState('#22c55e')
  const [rotateAngle, setRotateAngle] = useState(90)
  const [deletePagesInput, setDeletePagesInput] = useState('')
  const [reorderPagesInput, setReorderPagesInput] = useState('')
  const [signatureModalOpen, setSignatureModalOpen] = useState(false)
  const [pdfPageCount, setPdfPageCount] = useState(1)
  const [compressLevel, setCompressLevel] = useState('medium')
  const [compressionInfo, setCompressionInfo] = useState(null)
  const [unlockPassword, setUnlockPassword] = useState('')
  const [protectPassword, setProtectPassword] = useState('')
  const [protectConfirmPassword, setProtectConfirmPassword] = useState('')
  const [protectOwnerPassword, setProtectOwnerPassword] = useState('')
  const [redactPhrases, setRedactPhrases] = useState('')
  const [redactPages, setRedactPages] = useState('all')
  const [redactDetectEmail, setRedactDetectEmail] = useState(true)
  const [redactDetectPhone, setRedactDetectPhone] = useState(true)
  const [redactDetectCard, setRedactDetectCard] = useState(true)
  const [redactDetectPan, setRedactDetectPan] = useState(true)
  const [redactDetectAadhaar, setRedactDetectAadhaar] = useState(true)
  const [redactInfo, setRedactInfo] = useState(null)
  const [compareResult, setCompareResult] = useState(null)
  const [pageNumMode, setPageNumMode] = useState('single')
  const [pageNumPosition, setPageNumPosition] = useState('bottom-right')
  const [pageNumMargin, setPageNumMargin] = useState('recommended')
  const [pageNumFirstNumber, setPageNumFirstNumber] = useState(1)
  const [pageNumFrom, setPageNumFrom] = useState(1)
  const [pageNumTo, setPageNumTo] = useState(1)
  const [pageNumTextFormat, setPageNumTextFormat] = useState('number')
  const [pageNumFont, setPageNumFont] = useState('Helvetica')
  const [pageNumFontSize, setPageNumFontSize] = useState(10)
  const [pageNumBold, setPageNumBold] = useState(false)
  const [pageNumItalic, setPageNumItalic] = useState(false)
  const [pageNumUnderline, setPageNumUnderline] = useState(false)
  const [pageNumColor, setPageNumColor] = useState('#333333')
  const dispatch = useDispatch()
  const { user, token } = useSelector(s => s.auth)
  const isLoggedIn = isLoggedInSession(token, user)
  const isDemo = isDemoUser(user)
  const { promptAuthIfDemo } = useAuthPrompt()

  const tryDownload = (blob, name) => {
    downloadBlob(blob, name)
    return true
  }

  useEffect(() => {
    const requestedTool = searchParams.get('tool')
    if (requestedTool && tools.some(t => t.id === requestedTool)) {
      setActiveTool(requestedTool)
    }
  }, [searchParams])

  useEffect(() => {
    if (isLoggedIn || isDemo) dispatch(loadPdfHistory())
  }, [dispatch, isLoggedIn, isDemo, user?.id])

  const logToolActivity = (tool, filename, fileCount) => {
    const operation = tool === 'pagenums' ? 'pagenumbers' : tool
    dispatch(recordPdfActivity({
      operation,
      tool,
      filename,
      files: fileCount,
      metadata: { filename, tool },
    }))
  }

  const tool = tools.find(t => t.id === activeTool) || tools[0]

  const onDrop = useCallback(accepted => {
    setFiles(prev => {
      if (activeTool === 'compare') {
        return accepted.slice(0, 2)
      }
      const currentTool = tools.find(t => t.id === activeTool)
      if (currentTool?.multi === true) {
        return [...prev, ...accepted]
      }
      return accepted.slice(0, 1)
    })
    setDone(false)
    setCompressionInfo(null)
    setSplitResult(null)
    setCompareResult(null)
    setRedactInfo(null)
  }, [activeTool])

  const removeFile = (i) => setFiles(prev => prev.filter((_, idx) => idx !== i))

  useEffect(() => {
    if (!files[0] || !['sign', 'pagenums'].includes(activeTool)) {
      if (activeTool !== 'sign' && activeTool !== 'pagenums') setPdfPageCount(1)
      return
    }
    let cancelled = false
    ;(async () => {
      try {
        const { PDFDocument } = await import('pdf-lib')
        const doc = await PDFDocument.load(await files[0].slice(0).arrayBuffer())
        if (!cancelled) setPdfPageCount(Math.max(1, doc.getPageCount()))
      } catch {
        if (!cancelled) setPdfPageCount(1)
      }
    })()
    return () => { cancelled = true }
  }, [files, activeTool])

  useEffect(() => {
    if (activeTool !== 'pagenums') return
    setPageNumFrom(1)
    setPageNumTo(pdfPageCount)
  }, [pdfPageCount, activeTool])

  const resetToolState = () => {
    setFiles([])
    setDone(false)
    setCompressionInfo(null)
    setSplitResult(null)
    setCompareResult(null)
    setRedactInfo(null)
    setDeletePagesInput('')
    setReorderPagesInput('')
    setUnlockPassword('')
    setProtectPassword('')
    setProtectConfirmPassword('')
    setProtectOwnerPassword('')
    setRedactPhrases('')
    setRedactPages('all')
    setRedactDetectEmail(true)
    setRedactDetectPhone(true)
    setRedactDetectCard(true)
    setRedactDetectPan(true)
    setRedactDetectAadhaar(true)
  }

  const runProcess = async () => {
    setProcessing(true)
    setDone(false)
    setSplitResult(null)
    setCompareResult(null)
    setRedactInfo(null)
    try {
      let blob, filename
      switch (activeTool) {
        case 'merge':
          if (files.length < 2) { toast.error('Select at least 2 PDFs to merge'); setProcessing(false); return }
          blob = await mergePdfsClient(files)
          filename = 'merged.pdf'
          tryDownload(blob, filename)
          break
        case 'rotate':
          blob = await rotatePdfClient(files[0], rotateAngle)
          filename = `rotated_${files[0].name}`
          tryDownload(blob, filename)
          break
        case 'watermark':
          blob = await addWatermarkClient(files[0], {
            text: watermarkText || 'CONFIDENTIAL',
            fontSize: Number(watermarkFontSize) || 40,
            bold: watermarkBold,
            italic: watermarkItalic,
            position: watermarkPosition,
            opacity: watermarkOpacity / 100,
            rotation: Number(watermarkRotation) || 0,
            pagesInput: watermarkPages,
            color: watermarkColor,
          })
          filename = `watermarked_${files[0].name}`
          tryDownload(blob, filename)
          break
        case 'pagenums':
          if (pageNumFrom > pageNumTo) {
            toast.error('“From page” must be less than or equal to “to page”')
            setProcessing(false)
            return
          }
          blob = await addPageNumbersClient(files[0], {
            pageMode: pageNumMode,
            position: pageNumPosition,
            margin: pageNumMargin,
            firstNumber: pageNumFirstNumber,
            fromPage: pageNumFrom,
            toPage: pageNumTo,
            textFormat: pageNumTextFormat,
            fontFamily: pageNumFont,
            fontSize: pageNumFontSize,
            bold: pageNumBold,
            italic: pageNumItalic,
            underline: pageNumUnderline,
            color: pageNumColor,
          })
          filename = `numbered_${files[0].name}`
          tryDownload(blob, filename)
          break
        case 'split': {
          const parts = await splitPdfClient(files[0], splitMode, {
            pagesInput: splitPagesInput,
            rangesInput: splitRangesInput,
            sizeLimit: splitSizeLimit,
            sizeUnit: splitSizeUnit,
          })
          for (const part of parts) {
            tryDownload(part.blob, part.label)
          }
          setSplitResult(parts)
          filename = `split (${parts.length} files)`
          toast.success(`Created ${parts.length} PDF file${parts.length === 1 ? '' : 's'}`)
          break
        }
        case 'compress': {
          const compressed = await compressPdfClient(files[0], compressLevel)
          blob = compressed.blob
          filename = `compressed_${files[0].name}`
          setCompressionInfo(compressed)
          tryDownload(blob, filename)
          break
        }
        case 'delete': {
          const pages = deletePagesInput.split(',').map(s => Number(s.trim())).filter(n => Number.isInteger(n))
          const deleted = await deletePagesClient(files[0], pages)
          blob = deleted.blob
          filename = `pages_deleted_${files[0].name}`
          tryDownload(blob, filename)
          toast.success(`Deleted pages: ${deleted.deletedPages.join(', ')}`)
          break
        }
        case 'reorder': {
          const reordered = await reorderPagesClient(files[0], reorderPagesInput)
          blob = reordered.blob
          filename = `reordered_${files[0].name}`
          tryDownload(blob, filename)
          toast.success(`Pages reordered: ${reordered.order.join(' → ')}`)
          break
        }
        case 'unlock': {
          const unlocked = await unlockPdfClient(files[0], unlockPassword)
          blob = unlocked.blob
          filename = unlocked.filename
          tryDownload(blob, filename)
          toast.success('PDF unlocked successfully')
          break
        }
        case 'protect': {
          const protectedPdf = await protectPdfClient(files[0], {
            userPassword: protectPassword,
            confirmPassword: protectConfirmPassword,
            ownerPassword: protectOwnerPassword,
          })
          blob = protectedPdf.blob
          filename = protectedPdf.filename
          tryDownload(blob, filename)
          toast.success('PDF protected with password')
          break
        }
        case 'redact': {
          const redacted = await redactPdfClient(files[0], {
            phrasesInput: redactPhrases,
            pagesInput: redactPages,
            detectEmail: redactDetectEmail,
            detectPhone: redactDetectPhone,
            detectCard: redactDetectCard,
            detectPan: redactDetectPan,
            detectAadhaar: redactDetectAadhaar,
          })
          blob = redacted.blob
          filename = redacted.filename
          setRedactInfo(redacted)
          tryDownload(blob, filename)
          toast.success(`Redacted ${redacted.redactionCount} text block${redacted.redactionCount === 1 ? '' : 's'}`)
          break
        }
        case 'compare': {
          const report = await comparePdfsClient(files[0], files[1])
          setCompareResult(report)
          filename = `${files[0].name} vs ${files[1].name}`
          toast.success(report.identical ? 'PDFs are identical' : `Found differences on ${report.differentPages} page(s)`)
          break
        }
        default:
          toast('This tool is coming soon!', { icon: '🚧' })
          setProcessing(false)
          return
      }
      setDone(true)
      logToolActivity(activeTool, filename, activeTool === 'compare' ? 2 : files.length)
      if (activeTool !== 'compare' && !['split', 'unlock', 'protect', 'redact', 'delete', 'reorder'].includes(activeTool)) {
        toast.success('Done! File downloaded successfully')
      }
    } catch (err) {
      console.error(err)
      toast.error(getUserErrorMessage(err, 'pdf'))
    } finally {
      setProcessing(false)
    }
  }

  const handleProcess = async () => {
    if (activeTool === 'compare') {
      if (files.length < 2) { toast.error('Upload two PDF files to compare'); return }
      await runProcess()
      return
    }
    if (!files.length) {
      toast.error('Please upload at least one PDF file')
      return
    }
    if (promptAuthIfDemo(runProcess)) return
    await runProcess()
  }

  const originalFileSize = files[0] ? formatBytes(files[0].size) : null

  const runSignatureApply = async (config) => {
    setProcessing(true)
    try {
      const signed = await applySignatureToPdf(files[0], config)
      const filename = `signed_${files[0].name}`
      tryDownload(signed.blob, filename)
      setDone(true)
      logToolActivity('sign', filename, 1)
      toast.success(`Signature placed on page ${signed.pageNumber}`)
    } catch (err) {
      console.error(err)
      toast.error(getUserErrorMessage(err, 'pdf'))
    } finally {
      setProcessing(false)
    }
  }

  const handleSignatureApply = async (config) => {
    if (!files.length) return
    if (promptAuthIfDemo(() => runSignatureApply(config))) return
    await runSignatureApply(config)
  }

  return (
    <DashboardLayout title="PDF Tools" subtitle="Professional PDF operations in your browser">
      <div className="flex flex-col gap-4 lg:flex-row lg:gap-6">
        <div className="w-full lg:w-60 lg:shrink-0 space-y-2">
          <p className="text-xs font-bold text-gray-400 uppercase tracking-wider px-2 mb-3">Tools</p>
          <div className="overflow-x-auto lg:overflow-visible pb-1 toolbar-scroll-fade">
            <div className="flex gap-2 lg:flex-col lg:gap-3 min-w-max lg:min-w-0">
              {toolGroups.map(group => (
                <div key={group.title} className="flex gap-2 lg:flex-col lg:gap-1">
                  <p className="hidden lg:block px-2 pt-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    {group.title}
                  </p>
                  {group.tools.map(t => {
                    const Icon = t.icon
                    return (
                      <button key={t.id} onClick={() => { setActiveTool(t.id); resetToolState() }}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 text-left whitespace-nowrap lg:w-full ${
                          activeTool === t.id ? 'bg-emerald-100 text-emerald-700 font-semibold' : 'text-gray-600 hover:bg-emerald-50 hover:text-emerald-700'
                        }`}>
                        <Icon size={15} className="shrink-0" />
                        {t.label}
                      </button>
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex-1 min-w-0 w-full">
          <AnimatePresence mode="wait">
            <motion.div key={activeTool} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }}>
              <div className="card p-4 sm:p-6 mb-5">
                <div className="flex flex-wrap items-center gap-3 sm:gap-4 mb-5">
                  <div className="w-12 h-12 rounded-2xl flex items-center justify-center"
                    style={{ background: 'linear-gradient(135deg, #dcfce7, #bbf7d0)' }}>
                    <tool.icon size={22} className="text-emerald-600" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-bold text-lg text-gray-900">{tool.label}</h2>
                    <p className="text-sm text-gray-500">{tool.desc}</p>
                  </div>
                  {done && (
                    <div className="ml-auto flex items-center gap-2 text-emerald-600 text-sm font-semibold">
                      <CheckCircle2 size={16} /> Done!
                    </div>
                  )}
                </div>

                {activeTool === 'split' && (
                  <OptionSection title="Split Options">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {SPLIT_MODES.map(mode => (
                        <button key={mode.id} type="button" onClick={() => setSplitMode(mode.id)}
                          className={`rounded-xl border px-3 py-2.5 text-left transition-all ${
                            splitMode === mode.id ? 'border-emerald-500 bg-emerald-50 text-emerald-800' : 'border-gray-200 bg-white text-gray-600 hover:border-emerald-200'
                          }`}>
                          <p className="text-xs font-bold">{mode.label}</p>
                          <p className="text-[10px] opacity-70 mt-0.5">{mode.desc}</p>
                        </button>
                      ))}
                    </div>

                    {splitMode === 'pages' && (
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Page Numbers</label>
                        <input value={splitPagesInput} onChange={e => setSplitPagesInput(e.target.value)}
                          className="input-field" placeholder="e.g. 1, 3, 5" />
                        <p className="text-xs text-gray-500 mt-1">Each listed page becomes its own PDF.</p>
                      </div>
                    )}

                    {splitMode === 'ranges' && (
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Page Ranges</label>
                        <input value={splitRangesInput} onChange={e => setSplitRangesInput(e.target.value)}
                          className="input-field" placeholder="e.g. 1-3, 5-7, 10" />
                        <p className="text-xs text-gray-500 mt-1">Each range becomes one PDF file.</p>
                      </div>
                    )}

                    {splitMode === 'size' && (
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1.5">Max Size Per Part</label>
                          <input type="number" min="1" value={splitSizeLimit} onChange={e => setSplitSizeLimit(e.target.value)}
                            className="input-field" />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1.5">Unit</label>
                          <select value={splitSizeUnit} onChange={e => setSplitSizeUnit(e.target.value)} className="input-field">
                            <option value="MB">MB</option>
                            <option value="KB">KB</option>
                          </select>
                        </div>
                        <p className="col-span-2 text-xs text-gray-500">PDF splits into parts when size exceeds your limit.</p>
                      </div>
                    )}

                    {splitMode === 'all' && (
                      <p className="text-xs text-gray-500">Every page will be exported as a separate PDF file.</p>
                    )}
                  </OptionSection>
                )}

                {activeTool === 'compress' && (
                  <OptionSection title="Compression Settings">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {COMPRESS_LEVELS.map(level => (
                        <button key={level.id} type="button" onClick={() => setCompressLevel(level.id)}
                          className={`rounded-xl border px-3 py-2.5 text-left ${
                            compressLevel === level.id ? 'border-emerald-500 bg-emerald-50 text-emerald-800' : 'border-gray-200 bg-white text-gray-600'
                          }`}>
                          <p className="text-xs font-bold">{level.label}</p>
                          <p className="text-[10px] opacity-70">{level.desc}</p>
                        </button>
                      ))}
                    </div>
                    {originalFileSize && (
                      <div className="rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm">
                        <p className="text-gray-500">Original file size</p>
                        <p className="font-bold text-gray-900">{originalFileSize.primary}</p>
                        <p className="text-xs text-gray-400">{originalFileSize.secondary}</p>
                      </div>
                    )}
                  </OptionSection>
                )}

                {activeTool === 'watermark' && (
                  <>
                    <OptionSection title="Watermark Text">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Text</label>
                        <input value={watermarkText} onChange={e => setWatermarkText(e.target.value)}
                          className="input-field" placeholder="e.g. CONFIDENTIAL" />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1.5">Font Size</label>
                          <input type="number" min="8" max="120" value={watermarkFontSize}
                            onChange={e => setWatermarkFontSize(Number(e.target.value) || 40)} className="input-field" />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1.5">Text Color</label>
                          <input type="color" value={watermarkColor} onChange={e => setWatermarkColor(e.target.value)}
                            className="input-field h-11 p-1" />
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={() => setWatermarkBold(v => !v)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${watermarkBold ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-gray-600 border-gray-200'}`}>Bold</button>
                        <button type="button" onClick={() => setWatermarkItalic(v => !v)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold border italic ${watermarkItalic ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-gray-600 border-gray-200'}`}>Italic</button>
                      </div>
                    </OptionSection>

                    <OptionSection title="Position, Transparency & Pages">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Position</label>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {WATERMARK_POSITIONS.map(pos => (
                            <button key={pos.id} type="button" onClick={() => setWatermarkPosition(pos.id)}
                              className={`rounded-lg border px-2 py-2 text-xs font-semibold ${
                                watermarkPosition === pos.id ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-gray-200 text-gray-600'
                              }`}>{pos.label}</button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Transparency: {watermarkOpacity}%</label>
                        <input type="range" min="5" max="90" value={watermarkOpacity}
                          onChange={e => setWatermarkOpacity(Number(e.target.value))} className="w-full accent-emerald-600" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Rotation: {watermarkRotation}°</label>
                        <input type="range" min="0" max="360" step="15" value={watermarkRotation}
                          onChange={e => setWatermarkRotation(Number(e.target.value))} className="w-full accent-emerald-600" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Pages</label>
                        <input value={watermarkPages} onChange={e => setWatermarkPages(e.target.value)}
                          className="input-field" placeholder="all, 1-3, or 2,4,6" />
                        <p className="text-xs text-gray-500 mt-1">Use <strong>all</strong>, page ranges like <strong>1-5</strong>, or comma list <strong>2,4,6</strong>.</p>
                      </div>
                    </OptionSection>
                  </>
                )}

                {activeTool === 'pagenums' && (
                  <>
                    <OptionSection title="Page Number options">
                      <div>
                        <label className="block text-sm font-semibold text-gray-800 mb-2">Page mode</label>
                        <div className="flex flex-wrap gap-4">
                          <label className="flex items-center gap-2 cursor-pointer text-sm text-gray-700">
                            <input
                              type="radio"
                              name="pageNumMode"
                              checked={pageNumMode === 'single'}
                              onChange={() => setPageNumMode('single')}
                              className="text-emerald-600 focus:ring-emerald-500"
                            />
                            Single page
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer text-sm text-gray-700">
                            <input
                              type="radio"
                              name="pageNumMode"
                              checked={pageNumMode === 'facing'}
                              onChange={() => setPageNumMode('facing')}
                              className="text-emerald-600 focus:ring-emerald-500"
                            />
                            Facing pages
                          </label>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-4 items-start">
                        <div>
                          <label className="block text-sm font-semibold text-gray-800 mb-2">Position:</label>
                          <div className="inline-grid grid-cols-3 gap-1.5 rounded-xl border border-gray-200 bg-white p-2">
                            {PAGE_NUM_POSITIONS.map(pos => (
                              <button
                                key={pos.id}
                                type="button"
                                onClick={() => setPageNumPosition(pos.id)}
                                className={`h-12 w-12 rounded-md border transition-all ${
                                  pageNumPosition === pos.id
                                    ? 'border-rose-400 bg-rose-50'
                                    : 'border-gray-100 bg-gray-50 hover:border-gray-200'
                                }`}
                                title={pos.id.replace(/-/g, ' ')}
                              >
                                <span className={`mx-auto block h-2.5 w-2.5 rounded-full ${
                                  pageNumPosition === pos.id ? 'bg-rose-500' : 'bg-transparent'
                                }`} />
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="min-w-[160px]">
                          <label className="block text-sm font-semibold text-gray-800 mb-2">Margin:</label>
                          <select
                            value={pageNumMargin}
                            onChange={e => setPageNumMargin(e.target.value)}
                            className="input-field py-2.5 text-sm w-full"
                          >
                            <option value="recommended">Recommended</option>
                            <option value="small">Small</option>
                            <option value="big">Big</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-semibold text-gray-800 mb-2">Pages</label>
                        <div className="flex overflow-hidden rounded-lg border border-gray-200 bg-white max-w-xs">
                          <span className="flex items-center bg-gray-50 px-3 text-sm text-gray-600 border-r border-gray-200">
                            First number:
                          </span>
                          <input
                            type="number"
                            min="1"
                            value={pageNumFirstNumber}
                            onChange={e => setPageNumFirstNumber(Math.max(1, Number(e.target.value) || 1))}
                            className="flex-1 px-3 py-2 text-sm outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <p className="text-sm font-semibold text-gray-800 mb-2">Which pages do you want to number?</p>
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="flex overflow-hidden rounded-lg border border-gray-200 bg-white">
                            <span className="flex items-center bg-gray-50 px-3 text-sm text-gray-600 border-r border-gray-200">
                              from page
                            </span>
                            <input
                              type="number"
                              min="1"
                              max={pdfPageCount}
                              value={pageNumFrom}
                              onChange={e => setPageNumFrom(Math.max(1, Math.min(pdfPageCount, Number(e.target.value) || 1)))}
                              className="w-16 px-2 py-2 text-sm outline-none"
                            />
                          </div>
                          <div className="flex overflow-hidden rounded-lg border border-gray-200 bg-white">
                            <span className="flex items-center bg-gray-50 px-3 text-sm text-gray-600 border-r border-gray-200">
                              to
                            </span>
                            <input
                              type="number"
                              min="1"
                              max={pdfPageCount}
                              value={pageNumTo}
                              onChange={e => setPageNumTo(Math.max(1, Math.min(pdfPageCount, Number(e.target.value) || 1)))}
                              className="w-16 px-2 py-2 text-sm outline-none"
                            />
                          </div>
                          {files[0] && (
                            <span className="text-xs text-gray-500">of {pdfPageCount} pages</span>
                          )}
                        </div>
                      </div>
                    </OptionSection>

                    <OptionSection title="Text & format">
                      <div>
                        <label className="block text-sm font-semibold text-gray-800 mb-2">Text:</label>
                        <select
                          value={pageNumTextFormat}
                          onChange={e => setPageNumTextFormat(e.target.value)}
                          className="input-field py-2.5 text-sm w-full"
                        >
                          {PAGE_NUM_TEXT_FORMATS.map(fmt => (
                            <option key={fmt.id} value={fmt.id}>{fmt.label}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-sm font-semibold text-gray-800 mb-2">Text format:</label>
                        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2">
                          <select
                            value={pageNumFont}
                            onChange={e => setPageNumFont(e.target.value)}
                            className="border-0 bg-transparent text-sm font-medium text-gray-800 outline-none"
                          >
                            <option value="Helvetica">Arial</option>
                            <option value="Times">Times New Roman</option>
                            <option value="Courier">Courier</option>
                          </select>

                          <select
                            value={pageNumFontSize}
                            onChange={e => setPageNumFontSize(Number(e.target.value))}
                            className="border-0 bg-transparent text-sm font-medium text-gray-800 outline-none"
                          >
                            {PAGE_NUM_FONT_SIZES.map(size => (
                              <option key={size} value={size}>{size} pt</option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={() => setPageNumBold(v => !v)}
                            className={`px-2 py-1 rounded text-sm font-bold ${pageNumBold ? 'bg-gray-900 text-white' : 'text-gray-700 hover:bg-gray-100'}`}
                          >
                            B
                          </button>
                          <button
                            type="button"
                            onClick={() => setPageNumItalic(v => !v)}
                            className={`px-2 py-1 rounded text-sm italic ${pageNumItalic ? 'bg-gray-900 text-white' : 'text-gray-700 hover:bg-gray-100'}`}
                          >
                            I
                          </button>
                          <button
                            type="button"
                            onClick={() => setPageNumUnderline(v => !v)}
                            className={`px-2 py-1 rounded text-sm underline ${pageNumUnderline ? 'bg-gray-900 text-white' : 'text-gray-700 hover:bg-gray-100'}`}
                          >
                            U
                          </button>

                          <label className="ml-auto flex items-center gap-1 cursor-pointer">
                            <span className="text-sm font-bold text-gray-800 underline decoration-2">A</span>
                            <input
                              type="color"
                              value={pageNumColor}
                              onChange={e => setPageNumColor(e.target.value)}
                              className="h-7 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                            />
                          </label>
                        </div>
                      </div>
                    </OptionSection>
                  </>
                )}

                {activeTool === 'sign' && (
                  <div className="mb-4 rounded-xl border border-emerald-100 bg-emerald-50/60 p-4 text-sm text-emerald-900">
                    <p className="font-semibold">Digital signature</p>
                    <p className="mt-1 text-xs text-emerald-800/80">
                      Upload your PDF, add a typed, drawn, uploaded, or digital signature, then place it on the page preview before applying.
                    </p>
                  </div>
                )}

                {activeTool === 'unlock' && (
                  <OptionSection title="Unlock Settings">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">Current PDF Password</label>
                      <input type="password" value={unlockPassword} onChange={e => setUnlockPassword(e.target.value)}
                        className="input-field" placeholder="Enter the password used to open this PDF" />
                      <p className="text-xs text-gray-500 mt-1">
                        Enter the password if the PDF asks for one when opening. Velora verifies it, removes protection, and downloads an unlocked copy.
                      </p>
                    </div>
                  </OptionSection>
                )}

                {activeTool === 'protect' && (
                  <OptionSection title="Protection Settings">
                    <div className="space-y-3">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">User Password</label>
                        <input type="password" value={protectPassword} onChange={e => setProtectPassword(e.target.value)}
                          className="input-field" placeholder="Password required to open the PDF" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Confirm Password</label>
                        <input type="password" value={protectConfirmPassword} onChange={e => setProtectConfirmPassword(e.target.value)}
                          className="input-field" placeholder="Re-enter the same password" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Owner Password (optional)</label>
                        <input type="password" value={protectOwnerPassword} onChange={e => setProtectOwnerPassword(e.target.value)}
                          className="input-field" placeholder="Leave blank to reuse user password" />
                      </div>
                      <p className="text-xs text-gray-500">Anyone opening the PDF will be prompted for the user password in Adobe, Chrome, Edge, or mobile PDF apps.</p>
                    </div>
                  </OptionSection>
                )}

                {activeTool === 'redact' && (
                  <OptionSection title="Redaction Settings">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Auto-detect and remove</label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {[
                          { id: 'email', label: 'Email addresses', checked: redactDetectEmail, set: setRedactDetectEmail },
                          { id: 'phone', label: 'Mobile / phone numbers', checked: redactDetectPhone, set: setRedactDetectPhone },
                          { id: 'card', label: 'Debit / credit card numbers', checked: redactDetectCard, set: setRedactDetectCard },
                          { id: 'pan', label: 'PAN numbers', checked: redactDetectPan, set: setRedactDetectPan },
                          { id: 'aadhaar', label: 'Aadhaar numbers', checked: redactDetectAadhaar, set: setRedactDetectAadhaar },
                        ].map(option => (
                          <label key={option.id} className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700">
                            <input
                              type="checkbox"
                              checked={option.checked}
                              onChange={event => option.set(event.target.checked)}
                              className="rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                            />
                            {option.label}
                          </label>
                        ))}
                      </div>
                      <p className="text-xs text-gray-500 mt-2">Sensitive values are permanently burned into the page so they cannot be copied or searched.</p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">Custom Words or Phrases (optional)</label>
                      <textarea value={redactPhrases} onChange={e => setRedactPhrases(e.target.value)}
                        className="input-field min-h-[96px]" placeholder={'confidential\naccount holder name\ncompany address'} />
                      <p className="text-xs text-gray-500 mt-1">Separate multiple items with commas or new lines.</p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">Pages</label>
                      <input value={redactPages} onChange={e => setRedactPages(e.target.value)}
                        className="input-field" placeholder="all, 1-3, or 2,4,6" />
                    </div>
                  </OptionSection>
                )}

                {activeTool === 'compare' && (
                  <div className="mb-4 rounded-xl border border-violet-100 bg-violet-50/70 p-4 text-sm text-violet-900">
                    <p className="font-semibold">Compare two PDF files</p>
                    <p className="mt-1 text-xs text-violet-800/80">
                      Upload exactly two PDFs. Velora compares page count and text content page by page in your browser.
                    </p>
                  </div>
                )}

                {activeTool === 'delete' && (
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">Pages to Delete</label>
                    <input value={deletePagesInput} onChange={e => setDeletePagesInput(e.target.value)} className="input-field" placeholder="e.g. 2,4,7" />
                  </div>
                )}

                {activeTool === 'reorder' && (
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">New Page Order</label>
                    <input value={reorderPagesInput} onChange={e => setReorderPagesInput(e.target.value)} className="input-field" placeholder="e.g. 3,1,2" />
                  </div>
                )}

                {activeTool === 'rotate' && (
                  <div className="mb-4 flex flex-wrap gap-2">
                    {[90, 180, 270].map(a => (
                      <button key={a} onClick={() => setRotateAngle(a)}
                        className={`px-4 py-2 rounded-xl text-sm font-semibold border ${rotateAngle === a ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-gray-700 border-gray-200'}`}>
                        {a}°
                      </button>
                    ))}
                  </div>
                )}

                <FileDropzone onFiles={onDrop} multiple={tool.multi === true || activeTool === 'compare'} />
                <FileList files={files} onRemove={removeFile} />

                {activeTool === 'compare' && files.length > 0 && (
                  <p className="mt-2 text-xs text-gray-500">
                    {files.length}/2 PDFs selected{files.length < 2 ? ' — upload one more file to compare' : ''}
                  </p>
                )}

                {files.length > 0 && (
                  <motion.button initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                    onClick={activeTool === 'sign' ? () => setSignatureModalOpen(true) : handleProcess}
                    disabled={processing || (activeTool === 'compare' && files.length < 2)}
                    className="w-full btn-primary justify-center py-3.5 mt-5 text-base rounded-xl disabled:opacity-60">
                    {processing ? <><Loader2 size={16} className="animate-spin" /> Processing...</> : activeTool === 'sign'
                      ? <><PenLine size={16} /> Configure Signature</>
                      : activeTool === 'compare'
                        ? <><GitCompare size={16} /> Compare PDFs</>
                        : activeTool === 'unlock'
                          ? <><Unlock size={16} /> Unlock & Download</>
                          : activeTool === 'protect'
                            ? <><Shield size={16} /> Protect & Download</>
                            : activeTool === 'redact'
                              ? <><EyeOff size={16} /> Redact & Download</>
                              : activeTool === 'pagenums'
                                ? <><Hash size={16} /> Add page numbers</>
                                : <><Download size={16} /> Process & Download</>}
                  </motion.button>
                )}

                {activeTool === 'compress' && compressionInfo && (
                  <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm space-y-2">
                    <p className="font-semibold text-emerald-800">Compression Report</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="rounded-lg bg-white/80 p-3 border border-emerald-100">
                        <p className="text-xs text-gray-500">Original</p>
                        <p className="font-bold text-gray-900">{formatBytes(compressionInfo.originalBytes).primary}</p>
                        <p className="text-xs text-gray-400">{formatBytes(compressionInfo.originalBytes).secondary}</p>
                      </div>
                      <div className="rounded-lg bg-white/80 p-3 border border-emerald-100">
                        <p className="text-xs text-gray-500">Compressed</p>
                        <p className="font-bold text-gray-900">{formatBytes(compressionInfo.compressedBytes).primary}</p>
                        <p className="text-xs text-gray-400">{formatBytes(compressionInfo.compressedBytes).secondary}</p>
                      </div>
                      <div className="rounded-lg bg-white/80 p-3 border border-emerald-100">
                        <p className="text-xs text-gray-500">Saved</p>
                        <p className="font-bold text-emerald-700">{formatBytes(compressionInfo.savedBytes).primary}</p>
                        <p className="text-xs text-emerald-600">{compressionInfo.savedPercent.toFixed(1)}% smaller</p>
                      </div>
                    </div>
                  </div>
                )}

                {activeTool === 'split' && splitResult && (
                  <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm">
                    <p className="font-semibold text-emerald-800 mb-2">Split Result — {splitResult.length} file(s)</p>
                    <div className="space-y-2 max-h-40 overflow-y-auto">
                      {splitResult.map((part, i) => (
                        <div key={i} className="flex items-center justify-between rounded-lg bg-white/80 px-3 py-2 border border-emerald-100">
                          <span className="font-medium text-gray-800">{part.label}</span>
                          <span className="text-xs text-gray-500">
                            Pages {part.pages.join(', ')}
                            {part.size ? ` · ${formatBytes(part.size).primary}` : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activeTool === 'redact' && redactInfo && (
                  <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
                    <p className="font-semibold text-slate-800">Redaction complete</p>
                    <p className="mt-1 text-xs text-slate-600">
                      Permanently removed {redactInfo.redactionCount} sensitive region{redactInfo.redactionCount === 1 ? '' : 's'}.
                    </p>
                    {redactInfo.detected && (
                      <div className="mt-2 flex flex-wrap gap-2 text-xs">
                        {Object.entries(redactInfo.detected)
                          .filter(([, count]) => count > 0)
                          .map(([type, count]) => (
                            <span key={type} className="rounded-full bg-slate-200 px-2.5 py-1 font-medium text-slate-700">
                              {type}: {count}
                            </span>
                          ))}
                      </div>
                    )}
                    {redactInfo.phrases?.length > 0 && (
                      <p className="mt-2 text-xs text-slate-600">
                        Custom phrases: {redactInfo.phrases.join(', ')}
                      </p>
                    )}
                  </div>
                )}

                {activeTool === 'compare' && compareResult && (
                  <div className="mt-4 rounded-xl border border-violet-200 bg-violet-50 p-4 text-sm space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold text-violet-900">
                        {compareResult.identical ? 'PDFs are identical' : 'Differences found'}
                      </p>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                        compareResult.identical ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                      }`}>
                        {compareResult.identical ? 'Match' : `${compareResult.differentPages} page(s) differ`}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="rounded-lg bg-white/80 border border-violet-100 p-3">
                        <p className="font-semibold text-gray-800 truncate">{compareResult.fileA}</p>
                        <p className="text-gray-500 mt-1">{compareResult.pageCountA} page(s)</p>
                      </div>
                      <div className="rounded-lg bg-white/80 border border-violet-100 p-3">
                        <p className="font-semibold text-gray-800 truncate">{compareResult.fileB}</p>
                        <p className="text-gray-500 mt-1">{compareResult.pageCountB} page(s)</p>
                      </div>
                    </div>
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {compareResult.pages.map(entry => (
                        <div key={entry.page} className="rounded-lg bg-white/80 border border-violet-100 px-3 py-2 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-gray-800">Page {entry.page}</span>
                            <span className={
                              entry.status === 'match'
                                ? 'text-emerald-600 font-semibold'
                                : entry.status === 'missing'
                                  ? 'text-red-600 font-semibold'
                                  : 'text-amber-600 font-semibold'
                            }>
                              {entry.summary}
                              {entry.similarity != null ? ` · ${entry.similarity}% similar` : ''}
                            </span>
                          </div>
                          {entry.previewA && (
                            <p className="mt-1 text-gray-500 line-clamp-2"><span className="font-semibold text-gray-700">A:</span> {entry.previewA}</p>
                          )}
                          {entry.previewB && (
                            <p className="mt-1 text-gray-500 line-clamp-2"><span className="font-semibold text-gray-700">B:</span> {entry.previewB}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="card-green rounded-2xl p-4 flex items-start gap-3">
                <AlertCircle size={16} className="text-emerald-600 shrink-0 mt-0.5" />
                <div className="text-xs text-gray-600 leading-relaxed">
                  <span className="font-semibold text-emerald-700">100% Private:</span> All PDF operations run in your browser. Your files are never uploaded.
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {activeTool === 'pagenums' && files[0] && (
          <PageNumberPreviewPanel
            file={files[0]}
            position={pageNumPosition}
            pageMode={pageNumMode}
            fromPage={pageNumFrom}
            toPage={pageNumTo}
            onRemove={() => removeFile(0)}
          />
        )}
      </div>

      <SignatureModal
        open={signatureModalOpen}
        onClose={() => setSignatureModalOpen(false)}
        onApply={handleSignatureApply}
        user={user}
        defaultName={user?.name || ''}
        totalPages={pdfPageCount}
        pdfFile={files[0] || null}
      />
    </DashboardLayout>
  )
}
