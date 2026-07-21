import { useState, useRef, useCallback, useEffect } from 'react'
import { useDropzone } from 'react-dropzone'
import DashboardLayout from '../components/layout/DashboardLayout.jsx'
import {
  Upload, FileText, ChevronLeft, ChevronRight, ChevronUp, ChevronDown, ZoomIn, ZoomOut,
  Download, Trash2, Type, Pen, Loader2, Move, CheckCircle2, Eraser, RotateCw,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { getUserErrorMessage } from '../utils/userError.js'
import PlanGate from '../components/plan/PlanGate.jsx'
import { logDocumentActivity } from '../services/activityService.js'
import { PDFDocument, rgb, degrees } from 'pdf-lib'
import pdfjsLib from '../utils/pdfjsSetup.js'
import { extractAllTextBlocks, extractPageTextBlocks } from '../utils/pdfTextLayer.js'
import { detectFontForText, embedPdfFont } from '../utils/pdfEditorFonts.js'
import EditableTextBlock from '../components/pdf-editor/EditableTextBlock.jsx'
import TextFormatToolbar from '../components/pdf-editor/TextFormatToolbar.jsx'
import { useBreakpoint } from '../hooks/useBreakpoint.js'
import useAuthPrompt from '../hooks/useAuthPrompt.jsx'

const ZOOM_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2]
const RENDER_SCALE = 1.5

const TOOLS = [
  { id: 'select', icon: Move, label: 'Select' },
  { id: 'text', icon: Type, label: 'Text' },
  { id: 'draw', icon: Pen, label: 'Annotate' },
  { id: 'whiteout', icon: Eraser, label: 'Whiteout' },
]

function hexToRgb(hex) {
  const h = hex.replace('#', '')
  return rgb(
    parseInt(h.slice(0, 2), 16) / 255,
    parseInt(h.slice(2, 4), 16) / 255,
    parseInt(h.slice(4, 6), 16) / 255,
  )
}

function newId(prefix = 'block') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}

export default function PdfEditorPage() {
  const [pdfFile, setPdfFile] = useState(null)
  const [pdfBytes, setPdfBytes] = useState(null)
  const [pages, setPages] = useState([])
  const [currentPage, setCurrentPage] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [loading, setLoading] = useState(false)
  const [renderLoading, setRenderLoading] = useState(false)
  const [activeTool, setActiveTool] = useState('select')
  const [textBlocks, setTextBlocks] = useState([])
  const [drawAnnotations, setDrawAnnotations] = useState([])
  const [whiteouts, setWhiteouts] = useState([])
  const [selectedBlockId, setSelectedBlockId] = useState(null)
  const [drawing, setDrawing] = useState(false)
  const [drawPath, setDrawPath] = useState([])
  const [whiteoutStart, setWhiteoutStart] = useState(null)
  const [whiteoutPreview, setWhiteoutPreview] = useState(null)
  const [dragBlock, setDragBlock] = useState(null)
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 })
  const [pageOrder, setPageOrder] = useState([])
  const [pageRotations, setPageRotations] = useState([])
  const [activePanel, setActivePanel] = useState('pages')
  const [extractingText, setExtractingText] = useState(false)

  const canvasRef = useRef(null)
  const canvasWrapRef = useRef(null)
  const overlayRef = useRef(null)
  const pdfDocRef = useRef(null)
  const pageMetricsRef = useRef([])
  const breakpoint = useBreakpoint()
  const isCompact = breakpoint !== 'desktop'
  const { promptAuthIfDemo } = useAuthPrompt()

  const getCanvasPoint = (e) => {
    const canvas = canvasRef.current
    if (!canvas) return { x: 0, y: 0 }
    const rect = canvas.getBoundingClientRect()
    const clientX = e.clientX ?? e.touches?.[0]?.clientX ?? 0
    const clientY = e.clientY ?? e.touches?.[0]?.clientY ?? 0
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    }
  }

  const fitCanvasToWidth = useCallback(() => {
    if (!canvasRef.current || !canvasWrapRef.current) return
    const canvasW = canvasRef.current.width
    const available = canvasWrapRef.current.clientWidth - 16
    if (canvasW > 0 && available > 0 && canvasW > available) {
      const fit = Math.max(0.35, Math.min(1, available / canvasW))
      setZoom(fit)
    }
  }, [])

  const syncOverlaySize = () => {
    if (!canvasRef.current || !overlayRef.current) return
    overlayRef.current.width = canvasRef.current.width
    overlayRef.current.height = canvasRef.current.height
  }

  const renderAllThumbnails = async (pdfDoc, order) => {
    setRenderLoading(true)
    const rendered = []
    for (const pageIdx of order) {
      const page = await pdfDoc.getPage(pageIdx + 1)
      const vp = page.getViewport({ scale: 0.2 })
      const canvas = document.createElement('canvas')
      canvas.width = vp.width
      canvas.height = vp.height
      await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise
      rendered.push(canvas.toDataURL())
    }
    setPages(rendered)
    setRenderLoading(false)
  }

  const renderCurrentPage = async (displayIndex) => {
    if (!pdfDocRef.current || !canvasRef.current) return
    const sourceIndex = pageOrder[displayIndex]
    if (sourceIndex == null) return

    const page = await pdfDocRef.current.getPage(sourceIndex + 1)
    const rotation = pageRotations[displayIndex] || 0
    const vp = page.getViewport({ scale: RENDER_SCALE, rotation })
    const canvas = canvasRef.current
    canvas.width = vp.width
    canvas.height = vp.height
    syncOverlaySize()

    const pdfVp = page.getViewport({ scale: 1, rotation })
    pageMetricsRef.current[displayIndex] = {
      pdfWidth: pdfVp.width,
      pdfHeight: pdfVp.height,
      canvasW: canvas.width,
      canvasH: canvas.height,
    }

    const ctx = canvas.getContext('2d')
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    await page.render({ canvasContext: ctx, viewport: vp }).promise

    ;(whiteouts.filter(w => w.page === displayIndex) || []).forEach(w => {
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(w.x, w.y, w.width, w.height)
      ctx.strokeStyle = '#e5e7eb'
      ctx.lineWidth = 1
      ctx.strokeRect(w.x, w.y, w.width, w.height)
    })

    ;(drawAnnotations.filter(a => a.page === displayIndex) || []).forEach(ann => {
      if (ann.path?.length > 1) {
        ctx.strokeStyle = ann.color || '#22c55e'
        ctx.lineWidth = ann.size || 2
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.beginPath()
        ann.path.forEach((pt, j) => {
          if (j === 0) ctx.moveTo(pt.x, pt.y)
          else ctx.lineTo(pt.x, pt.y)
        })
        ctx.stroke()
      }
    })

    if (whiteoutPreview?.page === displayIndex) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)'
      ctx.fillRect(whiteoutPreview.x, whiteoutPreview.y, whiteoutPreview.width, whiteoutPreview.height)
      ctx.strokeStyle = '#3b82f6'
      ctx.setLineDash([4, 4])
      ctx.strokeRect(whiteoutPreview.x, whiteoutPreview.y, whiteoutPreview.width, whiteoutPreview.height)
      ctx.setLineDash([])
    }
  }

  const onDrop = useCallback(async (accepted) => {
    if (!accepted[0]) return
    setLoading(true)
    setExtractingText(true)
    try {
      const file = accepted[0]
      const arrayBuf = await file.arrayBuffer()
      const pdfDoc = await pdfjsLib.getDocument({ data: arrayBuf.slice(0) }).promise

      setPdfFile(file)
      setPdfBytes(arrayBuf)
      pdfDocRef.current = pdfDoc
      setTotalPages(pdfDoc.numPages)
      const order = [...Array(pdfDoc.numPages).keys()]
      setPageOrder(order)
      setPageRotations(Array(pdfDoc.numPages).fill(0))
      setCurrentPage(0)
      setDrawAnnotations([])
      setWhiteouts([])
      setSelectedBlockId(null)
      pageMetricsRef.current = Array(pdfDoc.numPages).fill(null)

      const blocks = await extractAllTextBlocks(pdfDoc, RENDER_SCALE)
      setTextBlocks(blocks)

      await renderAllThumbnails(pdfDoc, order)
      toast.success(`PDF loaded — ${blocks.length} text areas ready to edit`)
    } catch (err) {
      toast.error(getUserErrorMessage(err, 'pdf'))
      console.error(err)
    } finally {
      setLoading(false)
      setExtractingText(false)
    }
  }, [])

  useEffect(() => {
    if (pdfDocRef.current && totalPages > 0) {
      renderCurrentPage(currentPage).then(() => {
        if (isCompact) fitCanvasToWidth()
      })
    }
  }, [currentPage, drawAnnotations, whiteouts, pageOrder, pageRotations, totalPages, whiteoutPreview, isCompact, fitCanvasToWidth])

  const updateBlock = (id, patch) => {
    setTextBlocks(prev => prev.map(b => (b.id === id ? { ...b, ...patch } : b)))
  }

  const deleteBlock = (id) => {
    setTextBlocks(prev => prev.filter(b => b.id !== id))
    if (selectedBlockId === id) setSelectedBlockId(null)
  }

  const duplicateBlock = (block) => {
    const copy = {
      ...block,
      id: newId('copy'),
      type: 'new',
      x: block.x + 12,
      y: block.y + 12,
      modified: true,
    }
    setTextBlocks(prev => [...prev, copy])
    setSelectedBlockId(copy.id)
  }

  const addNewTextBlock = (x, y) => {
    const block = {
      id: newId('new'),
      page: currentPage,
      type: 'new',
      text: 'Type here',
      originalText: '',
      x,
      y,
      width: 120,
      height: 24,
      fontSize: 16,
      fontFamily: 'Noto Sans',
      color: '#111827',
      bold: false,
      italic: false,
      modified: true,
      hidden: false,
    }
    setTextBlocks(prev => [...prev, block])
    setSelectedBlockId(block.id)
    setActiveTool('select')
  }

  const handleCanvasClick = (e) => {
    if (activeTool === 'text') {
      const { x, y } = getCanvasPoint(e)
      addNewTextBlock(x, y)
      return
    }
    if (activeTool === 'select') {
      setSelectedBlockId(null)
    }
  }

  const handleCanvasMouseDown = (e) => {
    const point = getCanvasPoint(e)

    if (activeTool === 'draw') {
      setDrawing(true)
      setDrawPath([point])
      return
    }

    if (activeTool === 'whiteout') {
      setWhiteoutStart(point)
      setWhiteoutPreview({ page: currentPage, x: point.x, y: point.y, width: 0, height: 0 })
    }
  }

  const handleCanvasMouseMove = (e) => {
    const point = getCanvasPoint(e)

    if (drawing && activeTool === 'draw') {
      setDrawPath(prev => [...prev, point])
      if (overlayRef.current) {
        const ctx = overlayRef.current.getContext('2d')
        ctx.clearRect(0, 0, overlayRef.current.width, overlayRef.current.height)
        ctx.strokeStyle = '#22c55e'
        ctx.lineWidth = 2
        ctx.lineCap = 'round'
        ctx.beginPath()
        const path = [...drawPath, point]
        path.forEach((pt, j) => { if (j === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y) })
        ctx.stroke()
      }
      return
    }

    if (whiteoutStart && activeTool === 'whiteout') {
      const x = Math.min(whiteoutStart.x, point.x)
      const y = Math.min(whiteoutStart.y, point.y)
      const width = Math.abs(point.x - whiteoutStart.x)
      const height = Math.abs(point.y - whiteoutStart.y)
      setWhiteoutPreview({ page: currentPage, x, y, width, height })
    }

    if (dragBlock) {
      updateBlock(dragBlock, {
        x: point.x - dragOffset.x,
        y: point.y - dragOffset.y,
        modified: true,
      })
    }
  }

  const handleCanvasMouseUp = () => {
    if (drawing && activeTool === 'draw' && drawPath.length > 1) {
      setDrawAnnotations(prev => [...prev, { type: 'draw', path: drawPath, color: '#22c55e', size: 2, page: currentPage }])
      if (overlayRef.current) {
        const ctx = overlayRef.current.getContext('2d')
        ctx.clearRect(0, 0, overlayRef.current.width, overlayRef.current.height)
      }
    }
    setDrawing(false)
    setDrawPath([])

    if (whiteoutPreview && whiteoutPreview.width > 4 && whiteoutPreview.height > 4) {
      setWhiteouts(prev => [...prev, { ...whiteoutPreview, id: newId('wo') }])
      toast.success('Whiteout applied')
    }
    setWhiteoutStart(null)
    setWhiteoutPreview(null)
    setDragBlock(null)
  }

  const startBlockDrag = (e, block) => {
    e.stopPropagation()
    if (e.cancelable) e.preventDefault()
    const point = getCanvasPoint(e)
    setDragBlock(block.id)
    setDragOffset({ x: point.x - block.x, y: point.y - block.y })
    setSelectedBlockId(block.id)
  }

  useEffect(() => {
    if (!dragBlock) return undefined

    const onMove = (e) => {
      if (e.cancelable) e.preventDefault()
      const point = getCanvasPoint(e)
      updateBlock(dragBlock, {
        x: point.x - dragOffset.x,
        y: point.y - dragOffset.y,
        modified: true,
      })
    }

    const onEnd = () => setDragBlock(null)

    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onEnd)
    window.addEventListener('touchmove', onMove, { passive: false })
    window.addEventListener('touchend', onEnd)

    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onEnd)
      window.removeEventListener('touchmove', onMove)
      window.removeEventListener('touchend', onEnd)
    }
  }, [dragBlock, dragOffset.x, dragOffset.y])

  const swapDisplayPages = (from, to) => {
    const swap = arr => {
      const copy = [...arr]
      ;[copy[from], copy[to]] = [copy[to], copy[from]]
      return copy
    }
    setPageOrder(prev => swap(prev))
    setPages(prev => swap(prev))
    setPageRotations(prev => swap(prev))
    setTextBlocks(prev => prev.map(b => {
      if (b.page === from) return { ...b, page: to }
      if (b.page === to) return { ...b, page: from }
      return b
    }))
    setDrawAnnotations(prev => prev.map(a => {
      if (a.page === from) return { ...a, page: to }
      if (a.page === to) return { ...a, page: from }
      return a
    }))
    setWhiteouts(prev => prev.map(w => {
      if (w.page === from) return { ...w, page: to }
      if (w.page === to) return { ...w, page: from }
      return w
    }))
    pageMetricsRef.current = swap(pageMetricsRef.current)
    setCurrentPage(to)
  }

  const deletePage = () => {
    if (pageOrder.length <= 1) { toast.error('Cannot delete the only page'); return }
    const idx = currentPage
    setPageOrder(prev => prev.filter((_, i) => i !== idx))
    setPages(prev => prev.filter((_, i) => i !== idx))
    setPageRotations(prev => prev.filter((_, i) => i !== idx))
    setTextBlocks(prev => prev.filter(b => b.page !== idx).map(b => (b.page > idx ? { ...b, page: b.page - 1 } : b)))
    setDrawAnnotations(prev => prev.filter(a => a.page !== idx).map(a => (a.page > idx ? { ...a, page: a.page - 1 } : a)))
    setWhiteouts(prev => prev.filter(w => w.page !== idx).map(w => (w.page > idx ? { ...w, page: w.page - 1 } : w)))
    pageMetricsRef.current = pageMetricsRef.current.filter((_, i) => i !== idx)
    setTotalPages(n => n - 1)
    setCurrentPage(p => Math.max(0, Math.min(p, pageOrder.length - 2)))
    toast.success('Page deleted')
  }

  const rotatePage = async () => {
    const displayIdx = currentPage
    const newRot = ((pageRotations[displayIdx] || 0) + 90) % 360
    setPageRotations(prev => {
      const copy = [...prev]
      copy[displayIdx] = newRot
      return copy
    })

    if (pdfDocRef.current) {
      try {
        const sourceIndex = pageOrder[displayIdx]
        const page = await pdfDocRef.current.getPage(sourceIndex + 1)
        const freshBlocks = await extractPageTextBlocks(page, displayIdx, RENDER_SCALE, newRot)
        setTextBlocks(prev => [
          ...prev.filter(b => b.page !== displayIdx),
          ...freshBlocks.map(b => ({ ...b, page: displayIdx })),
        ])
      } catch (_) {}
    }
    toast.success('Page rotated — text re-aligned')
  }

  const canvasToPdfPoint = (x, y, metrics) => {
    if (!metrics) return { x, y }
    return {
      x: (x / metrics.canvasW) * metrics.pdfWidth,
      y: metrics.pdfHeight - (y / metrics.canvasH) * metrics.pdfHeight,
    }
  }

  const saveAndDownloadWork = async () => {
    if (!pdfBytes) return
    setLoading(true)
    try {
      const srcDoc = await PDFDocument.load(pdfBytes)
      const newDoc = await PDFDocument.create()
      const copied = await newDoc.copyPages(srcDoc, pageOrder)
      copied.forEach((page, i) => {
        const rot = pageRotations[i] || 0
        if (rot) page.setRotation(degrees(rot))
        newDoc.addPage(page)
      })

      const pdfPages = newDoc.getPages()
      const fontCache = new Map()

      const getFont = async (family, bold) => {
        const key = `${family}-${bold}`
        if (!fontCache.has(key)) fontCache.set(key, await embedPdfFont(newDoc, family, bold))
        return fontCache.get(key)
      }

      for (let displayIndex = 0; displayIndex < pdfPages.length; displayIndex++) {
        const page = pdfPages[displayIndex]
        const metrics = pageMetricsRef.current[displayIndex]
        const { pdfWidth, pdfHeight } = metrics || { pdfWidth: page.getWidth(), pdfHeight: page.getHeight() }

        whiteouts.filter(w => w.page === displayIndex).forEach(w => {
          const tl = canvasToPdfPoint(w.x, w.y + w.height, metrics)
          const br = canvasToPdfPoint(w.x + w.width, w.y, metrics)
          page.drawRectangle({
            x: tl.x,
            y: tl.y,
            width: br.x - tl.x,
            height: br.y - tl.y,
            color: rgb(1, 1, 1),
            borderWidth: 0,
          })
        })

        for (const block of textBlocks.filter(b => b.page === displayIndex)) {
          const needsRedraw = block.modified || block.type === 'new' || block.hidden
            || block.text !== block.originalText

          if (block.type === 'existing' && needsRedraw) {
            const pad = 2
            const tl = canvasToPdfPoint(block.x - pad, block.y + block.height + pad, metrics)
            const br = canvasToPdfPoint(block.x + block.width + pad, block.y - pad, metrics)
            page.drawRectangle({
              x: tl.x,
              y: tl.y,
              width: Math.max(br.x - tl.x, 20),
              height: Math.max(br.y - tl.y, block.fontSize),
              color: rgb(1, 1, 1),
              borderWidth: 0,
            })
          }

          if (block.hidden) continue
          if (!needsRedraw && block.type === 'existing') continue

          const fontFamily = block.fontFamily || detectFontForText(block.text)
          const font = await getFont(fontFamily, block.bold)
          const point = canvasToPdfPoint(block.x, block.y + block.fontSize * 0.85, metrics)
          page.drawText(block.text, {
            x: point.x,
            y: point.y,
            size: block.fontSize || 14,
            font,
            color: hexToRgb(block.color || '#111827'),
          })
        }

        drawAnnotations.filter(a => a.page === displayIndex).forEach(ann => {
          if (!ann.path?.length) return
          const [r, g, b] = [
            parseInt((ann.color || '#22c55e').slice(1, 3), 16) / 255,
            parseInt((ann.color || '#22c55e').slice(3, 5), 16) / 255,
            parseInt((ann.color || '#22c55e').slice(5, 7), 16) / 255,
          ]
          for (let i = 1; i < ann.path.length; i++) {
            page.drawLine({
              start: canvasToPdfPoint(ann.path[i - 1].x, ann.path[i - 1].y, metrics),
              end: canvasToPdfPoint(ann.path[i].x, ann.path[i].y, metrics),
              thickness: ann.size || 2,
              color: rgb(r, g, b),
            })
          }
        })
      }

      const finalBytes = await newDoc.save()
      const triggerDownload = () => {
        const blob = new Blob([finalBytes], { type: 'application/pdf' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `edited_${pdfFile.name}`
        a.click()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
      }
      triggerDownload()
      await logDocumentActivity('pdf-edit', {
        metadata: { filename: `edited_${pdfFile.name}` },
      })
      toast.success('PDF saved with all edits!')
    } catch (err) {
      console.error(err)
      toast.error(getUserErrorMessage(err, 'pdf'))
    } finally {
      setLoading(false)
    }
  }

  const handleSaveAndDownload = async () => {
    if (!pdfBytes) return
    if (promptAuthIfDemo(saveAndDownloadWork)) return
    await saveAndDownloadWork()
  }

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop, multiple: false, accept: { 'application/pdf': ['.pdf'] },
  })

  const zoomIn = () => { const next = ZOOM_STEPS.find(z => z > zoom); if (next) setZoom(next) }
  const zoomOut = () => { const prev = [...ZOOM_STEPS].reverse().find(z => z < zoom); if (prev) setZoom(prev) }

  const pageBlocks = textBlocks.filter(b => b.page === currentPage && !b.hidden)
  const selectedBlock = textBlocks.find(b => b.id === selectedBlockId)

  const cursorStyle = activeTool === 'text' ? 'text'
    : activeTool === 'draw' ? 'crosshair'
      : activeTool === 'whiteout' ? 'cell'
        : 'default'

  return (
    <DashboardLayout
      title={pdfFile ? undefined : 'PDF Editor'}
      subtitle={pdfFile ? undefined : 'Edit text, Gujarati, Hindi & all fonts — full PDF editing'}
      hideHeader={Boolean(pdfFile)}
      compact={Boolean(pdfFile)}
    >
      <PlanGate
        feature="all_pdf_tools"
        title="PDF Editor"
        message="Upgrade to Pro for full access to all Velora PDF tools."
      >
      {!pdfFile ? (
        <div className="max-w-2xl mx-auto">
          <div {...getRootProps()} className={`drop-zone ${isDragActive ? 'active' : ''} py-20`}>
            <input {...getInputProps()} />
            <div className="flex flex-col items-center gap-4">
              <div className="w-20 h-20 rounded-3xl bg-emerald-50 flex items-center justify-center border-2 border-emerald-200">
                {loading ? <Loader2 size={36} className="text-emerald-500 animate-spin" /> : <FileText size={36} className="text-emerald-500" />}
              </div>
              <div className="text-center">
                <p className="font-bold text-gray-800 text-lg">{isDragActive ? 'Drop your PDF here' : 'Open PDF to Edit'}</p>
                <p className="text-gray-400 text-sm mt-2">Edit existing text, Gujarati, Hindi, Tamil, Bengali & more</p>
              </div>
            </div>
          </div>
          <div className="mt-6 card-green rounded-2xl p-5">
            <h3 className="font-bold text-emerald-800 mb-3 text-sm">Full PDF editing</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[
                'Click any text to edit in place',
                'Gujarati & Hindi font support',
                'Bold, size, color formatting',
                'Whiteout & draw annotations',
                'Reorder, rotate & delete pages',
                'Save with Unicode fonts embedded',
              ].map(f => (
                <div key={f} className="flex items-center gap-2 text-xs text-gray-600">
                  <CheckCircle2 size={12} className="text-emerald-500 shrink-0" /> {f}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="page-shell flex flex-col gap-3 lg:gap-4 lg:h-[calc(100dvh-112px)]">
          {/* Mobile / tablet: horizontal page strip */}
          <div className="lg:hidden -mx-1">
            <div className="toolbar-scroll gap-2 pb-2">
              {pages.map((pg, i) => (
                <button key={i} type="button" onClick={() => setCurrentPage(i)}
                  className={`relative shrink-0 w-14 rounded-lg overflow-hidden border-2 transition-all ${
                    currentPage === i ? 'border-emerald-500' : 'border-gray-200'
                  }`}>
                  <img src={pg} alt={`Page ${i + 1}`} className="w-full aspect-[3/4] object-cover" />
                  <span className="absolute bottom-0.5 right-0.5 rounded bg-white/90 px-1 text-[10px] font-bold">{i + 1}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col lg:flex-row gap-3 lg:gap-4 flex-1 min-h-0">
            {/* Desktop sidebar */}
            <div className="hidden lg:flex lg:w-52 xl:w-56 shrink-0 flex-col gap-3">
              <div className="flex gap-1 bg-gray-100 rounded-xl p-1">
                {['pages', 'tools'].map(p => (
                  <button key={p} type="button" onClick={() => setActivePanel(p)}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all capitalize ${
                      activePanel === p ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'
                    }`}>{p}</button>
                ))}
              </div>

              {activePanel === 'pages' && (
                <div className="flex-1 overflow-y-auto space-y-2 scrollbar-thin min-h-0">
                  {renderLoading ? (
                    <div className="text-center py-8 text-gray-400 text-xs">
                      <Loader2 size={20} className="animate-spin mx-auto mb-2" /> Rendering...
                    </div>
                  ) : pages.map((pg, i) => (
                    <div key={i} onClick={() => setCurrentPage(i)}
                      className={`relative cursor-pointer rounded-xl overflow-hidden border-2 transition-all ${
                        currentPage === i ? 'border-emerald-500 shadow-glow-sm' : 'border-gray-200 hover:border-emerald-300'
                      }`}>
                      <img src={pg} alt={`Page ${i + 1}`} className="w-full" />
                      <div className="absolute bottom-1 right-1 bg-white/90 rounded-md px-1.5 py-0.5 text-xs font-bold">{i + 1}</div>
                    </div>
                  ))}
                </div>
              )}

              {activePanel === 'tools' && (
                <div className="space-y-2">
                  {TOOLS.map(t => {
                    const Icon = t.icon
                    return (
                      <button key={t.id} type="button" onClick={() => { setActiveTool(t.id); setSelectedBlockId(null) }}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                          activeTool === t.id ? 'bg-emerald-100 text-emerald-700 font-semibold' : 'text-gray-600 hover:bg-emerald-50'
                        }`}>
                        <Icon size={15} />{t.label}
                      </button>
                    )
                  })}
                  <div className="border-t border-gray-100 pt-2 space-y-2">
                    <button type="button" onClick={() => swapDisplayPages(currentPage, currentPage - 1)} disabled={currentPage === 0}
                      className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-gray-600 hover:bg-emerald-50 disabled:opacity-40">
                      <ChevronUp size={15} /> Move Up
                    </button>
                    <button type="button" onClick={() => swapDisplayPages(currentPage, currentPage + 1)} disabled={currentPage >= pageOrder.length - 1}
                      className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-gray-600 hover:bg-emerald-50 disabled:opacity-40">
                      <ChevronDown size={15} /> Move Down
                    </button>
                    <button type="button" onClick={rotatePage} className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-gray-600 hover:bg-emerald-50">
                      <RotateCw size={15} /> Rotate 90°
                    </button>
                    <button type="button" onClick={deletePage} className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-red-500 hover:bg-red-50">
                      <Trash2 size={15} /> Delete Page
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="flex-1 flex flex-col gap-2 sm:gap-3 min-w-0 min-h-0">
              {/* Tools — horizontal scroll on mobile */}
              <div className="rounded-xl sm:rounded-2xl border border-gray-100 bg-white px-2 py-2 shadow-sm toolbar-scroll-fade">
                <div className="toolbar-scroll">
                  {TOOLS.map(t => {
                    const Icon = t.icon
                    return (
                      <button key={t.id} type="button" onClick={() => { setActiveTool(t.id); setSelectedBlockId(null) }}
                        className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                          activeTool === t.id ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-100'
                        }`}>
                        <Icon size={14} />
                        <span className="whitespace-nowrap">{t.label}</span>
                      </button>
                    )
                  })}
                  <button type="button" onClick={rotatePage}
                    className="flex shrink-0 items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 lg:hidden">
                    <RotateCw size={14} /> Rotate
                  </button>
                  <button type="button" onClick={() => swapDisplayPages(currentPage, currentPage - 1)} disabled={currentPage === 0}
                    className="flex shrink-0 items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 disabled:opacity-40 lg:hidden">
                    <ChevronUp size={14} /> Up
                  </button>
                  <button type="button" onClick={() => swapDisplayPages(currentPage, currentPage + 1)} disabled={currentPage >= pageOrder.length - 1}
                    className="flex shrink-0 items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 disabled:opacity-40 lg:hidden">
                    <ChevronDown size={14} /> Down
                  </button>
                  <button type="button" onClick={deletePage}
                    className="flex shrink-0 items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold text-red-500 hover:bg-red-50 lg:hidden">
                    <Trash2 size={14} /> Delete
                  </button>
                </div>
                <p className="mt-1.5 px-1 text-[11px] text-gray-500 truncate sm:text-xs">
                  {extractingText ? 'Extracting text…' : `${pageBlocks.length} editable areas · pinch-scroll canvas on mobile`}
                </p>
              </div>

              {/* Page nav + zoom + save */}
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2 bg-white rounded-xl sm:rounded-2xl border border-gray-100 px-2 sm:px-3 py-2 shadow-sm">
                <div className="flex flex-wrap items-center justify-center gap-1 sm:gap-2">
                  <button type="button" onClick={() => setCurrentPage(p => Math.max(0, p - 1))} disabled={currentPage === 0}
                    className="w-9 h-9 rounded-lg flex items-center justify-center text-gray-500 hover:bg-emerald-50 disabled:opacity-30">
                    <ChevronLeft size={16} />
                  </button>
                  <span className="text-xs sm:text-sm font-medium min-w-[64px] text-center">{currentPage + 1} / {pageOrder.length}</span>
                  <button type="button" onClick={() => setCurrentPage(p => Math.min(pageOrder.length - 1, p + 1))} disabled={currentPage >= pageOrder.length - 1}
                    className="w-9 h-9 rounded-lg flex items-center justify-center text-gray-500 hover:bg-emerald-50 disabled:opacity-30">
                    <ChevronRight size={16} />
                  </button>
                  <div className="flex items-center gap-1 ml-0 sm:ml-2 pl-0 sm:pl-2 border-0 sm:border-l border-gray-100">
                    <button type="button" onClick={zoomOut} className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-emerald-50"><ZoomOut size={15} /></button>
                    <span className="text-xs sm:text-sm font-semibold min-w-[44px] text-center">{Math.round(zoom * 100)}%</span>
                    <button type="button" onClick={zoomIn} className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-emerald-50"><ZoomIn size={15} /></button>
                    {isCompact && (
                      <button type="button" onClick={fitCanvasToWidth} className="text-xs font-semibold text-emerald-700 px-2 py-1 rounded-lg hover:bg-emerald-50">
                        Fit
                      </button>
                    )}
                  </div>
                </div>
                <button type="button" onClick={handleSaveAndDownload} disabled={loading}
                  className="btn-primary w-full sm:w-auto py-2 px-3 sm:px-4 text-sm disabled:opacity-60">
                  {loading ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                  <span className="sm:inline">Save PDF</span>
                </button>
              </div>

              {/* Canvas */}
              <div ref={canvasWrapRef} className="editor-canvas-wrap flex-1 bg-gray-100 rounded-xl sm:rounded-2xl p-2 sm:p-4 min-h-[45vh] sm:min-h-[50vh] lg:min-h-0">
                <div className="relative shadow-xl rounded-lg overflow-visible bg-white max-w-full"
                  style={{ transform: `scale(${zoom})`, transformOrigin: 'top center', transition: 'transform 0.2s' }}>
                  <canvas ref={canvasRef}
                    className={`max-w-full h-auto ${activeTool === 'draw' || activeTool === 'whiteout' ? 'touch-none' : ''}`}
                    onClick={handleCanvasClick}
                    onMouseDown={handleCanvasMouseDown}
                    onMouseMove={handleCanvasMouseMove}
                    onMouseUp={handleCanvasMouseUp}
                    onMouseLeave={handleCanvasMouseUp}
                    onTouchStart={handleCanvasMouseDown}
                    onTouchMove={handleCanvasMouseMove}
                    onTouchEnd={handleCanvasMouseUp}
                    style={{ cursor: cursorStyle, display: 'block' }}
                  />
                  <canvas ref={overlayRef} className="absolute top-0 left-0 pointer-events-none max-w-full" />

                  <div className="absolute inset-0 max-w-full" style={{ pointerEvents: activeTool === 'draw' || activeTool === 'whiteout' ? 'none' : 'auto' }}>
                    {pageBlocks.map(block => (
                      <EditableTextBlock
                        key={block.id}
                        block={block}
                        selected={selectedBlockId === block.id}
                        activeTool={activeTool}
                        onSelect={() => { setSelectedBlockId(block.id); setActiveTool('select') }}
                        onChange={patch => updateBlock(block.id, patch)}
                        onDuplicate={() => duplicateBlock(block)}
                        onDelete={() => deleteBlock(block.id)}
                        onDragStart={e => startBlockDrag(e, block)}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] sm:text-xs text-gray-400 px-1 pb-1 lg:pb-0">
                <span className="truncate max-w-[140px] sm:max-w-none">{pdfFile.name}</span>
                <span className="hidden sm:inline">•</span>
                <span>{textBlocks.length} blocks</span>
                <span className="hidden sm:inline">•</span>
                <span className="text-emerald-600">Gujarati · Hindi · EN</span>
              </div>
            </div>
          </div>

          {/* Mobile docked text format bar */}
          {selectedBlock && (
            <TextFormatToolbar
              docked
              block={selectedBlock}
              onChange={patch => updateBlock(selectedBlock.id, patch)}
              onDuplicate={() => duplicateBlock(selectedBlock)}
              onDelete={() => deleteBlock(selectedBlock.id)}
            />
          )}
        </div>
      )}
      </PlanGate>
    </DashboardLayout>
  )
}
