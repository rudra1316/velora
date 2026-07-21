import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Loader2, Move, MousePointerClick, AlertCircle, RefreshCw } from 'lucide-react'
import { getUserErrorMessage } from '../../utils/userError.js'

import { getPdfJs } from '../../utils/pdfjsSetup.js'

function defaultPdfPosition(pageWidth, pageHeight, boxWidth, boxHeight) {
  return {
    x: Math.max(24, pageWidth - boxWidth - 48),
    y: Math.max(24, pageHeight * 0.12),
  }
}

function pdfToScreen(pdfX, pdfY, pageHeight, scale, boxHeight) {
  return {
    left: pdfX * scale,
    top: (pageHeight - pdfY - boxHeight) * scale,
  }
}

function screenToPdf(left, top, pageHeight, scale, boxHeight) {
  return {
    x: left / scale,
    y: pageHeight - top / scale - boxHeight,
  }
}

function parseQuickPreset(quickPosition) {
  if (!quickPosition) return null
  return String(quickPosition).replace(/-\d+$/, '')
}

export default function SignaturePlacementCanvas({
  pdfFile,
  pageNumber,
  totalPages,
  onPageChange,
  boxWidthPdf = 220,
  boxHeightPdf = 64,
  signatureScale = 1,
  onPositionChange,
  signaturePreview,
  quickPosition,
}) {
  const canvasRef = useRef(null)
  const containerRef = useRef(null)
  const dragRef = useRef(null)
  const pdfDocRef = useRef(null)
  const pdfBytesRef = useRef(null)
  const pdfFileKeyRef = useRef('')
  const renderTaskRef = useRef(null)
  const loadSeqRef = useRef(0)
  const onPositionChangeRef = useRef(onPositionChange)
  const pageMetricsRef = useRef({ width: 595, height: 842, scale: 1 })
  const screenPosRef = useRef({ left: 0, top: 0 })
  const scaledBoxWRef = useRef(boxWidthPdf * signatureScale)
  const scaledBoxHRef = useRef(boxHeightPdf * signatureScale)

  const cancelActiveRender = useCallback(() => {
    if (!renderTaskRef.current) return
    try {
      renderTaskRef.current.cancel()
    } catch (_) {
      // Ignore cancel errors from completed renders.
    }
    renderTaskRef.current = null
  }, [])

  const [pageMetrics, setPageMetrics] = useState({ width: 595, height: 842, scale: 1 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [screenPos, setScreenPos] = useState({ left: 0, top: 0 })

  const scaledBoxW = boxWidthPdf * signatureScale
  const scaledBoxH = boxHeightPdf * signatureScale

  onPositionChangeRef.current = onPositionChange
  pageMetricsRef.current = pageMetrics
  screenPosRef.current = screenPos
  scaledBoxWRef.current = scaledBoxW
  scaledBoxHRef.current = scaledBoxH

  const { width: pageWidth, height: pageHeight, scale } = pageMetrics
  const displayWidth = pageWidth * scale
  const displayHeight = pageHeight * scale
  const boxScreenW = scaledBoxW * scale
  const boxScreenH = scaledBoxH * scale

  const emitPdfPosition = useCallback((left, top, metrics, boxW, boxH) => {
    const clampedLeft = Math.min(Math.max(0, left), Math.max(0, metrics.width * metrics.scale - boxW * metrics.scale))
    const clampedTop = Math.min(Math.max(0, top), Math.max(0, metrics.height * metrics.scale - boxH * metrics.scale))
    const nextPos = { left: clampedLeft, top: clampedTop }
    setScreenPos(nextPos)
    screenPosRef.current = nextPos
    const pdf = screenToPdf(clampedLeft, clampedTop, metrics.height, metrics.scale, boxH)
    onPositionChangeRef.current?.({
      x: Math.max(0, Math.min(metrics.width - boxW, pdf.x)),
      y: Math.max(0, Math.min(metrics.height - boxH, pdf.y)),
    })
  }, [])

  const placeFromPreset = useCallback((preset, metrics = pageMetricsRef.current, boxW = scaledBoxW, boxH = scaledBoxH) => {
    const margin = 32
    const pw = metrics.width
    const ph = metrics.height
    let pdfPos = defaultPdfPosition(pw, ph, boxW, boxH)

    if (preset === 'top-left') pdfPos = { x: margin, y: ph - boxH - margin }
    if (preset === 'top-right') pdfPos = { x: pw - boxW - margin, y: ph - boxH - margin }
    if (preset === 'center') pdfPos = { x: (pw - boxW) / 2, y: (ph - boxH) / 2 }
    if (preset === 'bottom-left') pdfPos = { x: margin, y: margin }
    if (preset === 'bottom-right') pdfPos = { x: pw - boxW - margin, y: margin }
    if (preset === 'bottom-center') pdfPos = { x: (pw - boxW) / 2, y: margin }

    const screen = pdfToScreen(pdfPos.x, pdfPos.y, ph, metrics.scale, boxH)
    emitPdfPosition(screen.left, screen.top, metrics, boxW, boxH)
  }, [emitPdfPosition, scaledBoxW, scaledBoxH])

  const renderPage = useCallback(async (pdf, pageNum, boxW, boxH, seq) => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) {
      throw new Error('Preview is not ready yet. Please try again.')
    }

    cancelActiveRender()
    await new Promise(resolve => requestAnimationFrame(resolve))
    if (seq !== loadSeqRef.current) return false

    const page = await pdf.getPage(pageNum)
    if (seq !== loadSeqRef.current) return false

    const viewport = page.getViewport({ scale: 1 })
    const containerWidth = Math.max(container.clientWidth || 320, 280)
    const nextScale = Math.min(containerWidth / viewport.width, 1.5)
    const scaledViewport = page.getViewport({ scale: nextScale })

    canvas.width = scaledViewport.width
    canvas.height = scaledViewport.height
    canvas.style.width = `${scaledViewport.width}px`
    canvas.style.height = `${scaledViewport.height}px`

    const ctx = canvas.getContext('2d')
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    const renderTask = page.render({ canvasContext: ctx, viewport: scaledViewport })
    renderTaskRef.current = renderTask

    try {
      await renderTask.promise
    } catch (err) {
      if (err?.name === 'RenderingCancelledException') return false
      throw err
    } finally {
      if (renderTaskRef.current === renderTask) {
        renderTaskRef.current = null
      }
    }

    if (seq !== loadSeqRef.current) return false

    const metrics = { width: viewport.width, height: viewport.height, scale: nextScale }
    setPageMetrics(metrics)
    pageMetricsRef.current = metrics

    const pdfPos = defaultPdfPosition(viewport.width, viewport.height, boxW, boxH)
    const screen = pdfToScreen(pdfPos.x, pdfPos.y, viewport.height, nextScale, boxH)
    emitPdfPosition(screen.left, screen.top, metrics, boxW, boxH)
    return true
  }, [cancelActiveRender, emitPdfPosition])

  const loadPdfPreview = useCallback(async () => {
    if (!pdfFile) {
      setLoading(false)
      setError('')
      return
    }

    const seq = ++loadSeqRef.current
    cancelActiveRender()
    setLoading(true)
    setError('')

    try {
      const fileKey = `${pdfFile.name}-${pdfFile.size}-${pdfFile.lastModified}`
      if (pdfFileKeyRef.current !== fileKey || !pdfBytesRef.current) {
        pdfBytesRef.current = await pdfFile.arrayBuffer()
        pdfFileKeyRef.current = fileKey
        pdfDocRef.current = null
      }
      if (seq !== loadSeqRef.current) return

      const pdfjsLib = await getPdfJs()
      if (!pdfDocRef.current) {
        pdfDocRef.current = await pdfjsLib.getDocument({ data: pdfBytesRef.current.slice(0) }).promise
      }
      if (seq !== loadSeqRef.current) return

      const rendered = await renderPage(
        pdfDocRef.current,
        pageNumber,
        scaledBoxWRef.current,
        scaledBoxHRef.current,
        seq,
      )
      if (!rendered || seq !== loadSeqRef.current) return
    } catch (err) {
      if (seq !== loadSeqRef.current) return
      console.error('Signature preview error:', err)
      setError(getUserErrorMessage(err, 'pdf'))
      onPositionChangeRef.current?.(null)
    } finally {
      if (seq === loadSeqRef.current) {
        setLoading(false)
      }
    }
  }, [pdfFile, pageNumber, renderPage, cancelActiveRender])

  useEffect(() => {
    loadPdfPreview()
    return () => {
      loadSeqRef.current += 1
      cancelActiveRender()
    }
  }, [loadPdfPreview, cancelActiveRender])

  useEffect(() => {
    if (loading || error) return
    const pos = screenPosRef.current
    emitPdfPosition(pos.left, pos.top, pageMetricsRef.current, scaledBoxW, scaledBoxH)
  }, [signatureScale, scaledBoxW, scaledBoxH, loading, error, emitPdfPosition])

  useEffect(() => {
    const preset = parseQuickPreset(quickPosition)
    if (!preset || loading || error) return
    placeFromPreset(preset)
  }, [quickPosition, loading, error, placeFromPreset])

  const onPointerDown = (e) => {
    e.preventDefault()
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origLeft: screenPos.left,
      origTop: screenPos.top,
    }
  }

  const onPointerMove = (e) => {
    if (!dragRef.current || dragRef.current.pointerId !== e.pointerId) return
    const dx = e.clientX - dragRef.current.startX
    const dy = e.clientY - dragRef.current.startY
    emitPdfPosition(
      dragRef.current.origLeft + dx,
      dragRef.current.origTop + dy,
      pageMetricsRef.current,
      scaledBoxW,
      scaledBoxH,
    )
  }

  const onPointerUp = (e) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
  }

  const onCanvasClick = (e) => {
    if (dragRef.current || loading || error) return
    const rect = e.currentTarget.getBoundingClientRect()
    const left = e.clientX - rect.left - boxScreenW / 2
    const top = e.clientY - rect.top - boxScreenH / 2
    emitPdfPosition(left, top, pageMetricsRef.current, scaledBoxW, scaledBoxH)
  }

  if (!pdfFile) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50 p-6 sm:p-8 text-center text-sm text-gray-500">
        Upload a PDF first to place your signature on the page.
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs font-semibold text-gray-600 flex items-center gap-1.5">
          <Move size={14} className="text-emerald-600 shrink-0" />
          Drag anywhere or tap the page to place your signature
        </p>
        <div className="flex items-center gap-1 rounded-lg border border-gray-200 bg-white p-1 self-start sm:self-auto">
          <button type="button" disabled={pageNumber <= 1 || loading}
            onClick={() => onPageChange?.(pageNumber - 1)}
            className="rounded-md p-1.5 text-gray-700 hover:bg-gray-100 disabled:opacity-40">
            <ChevronLeft size={16} strokeWidth={2.5} />
          </button>
          <span className="min-w-[88px] text-center text-xs font-bold text-gray-700">
            Page {pageNumber} / {totalPages}
          </span>
          <button type="button" disabled={pageNumber >= totalPages || loading}
            onClick={() => onPageChange?.(pageNumber + 1)}
            className="rounded-md p-1.5 text-gray-700 hover:bg-gray-100 disabled:opacity-40">
            <ChevronRight size={16} strokeWidth={2.5} />
          </button>
        </div>
      </div>

      <p className="flex items-center gap-1.5 text-[11px] text-gray-500">
        <MousePointerClick size={12} />
        Click any spot on the PDF — your signature is not locked inside a box.
      </p>

      <div ref={containerRef} className="signature-placement-shell relative min-h-[280px] sm:min-h-[360px]">
        {loading && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-lg bg-white/90">
            <Loader2 size={28} className="animate-spin text-emerald-600" />
            <p className="text-sm font-medium text-gray-600">Loading PDF preview...</p>
          </div>
        )}

        {!loading && error && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-lg bg-white p-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-500">
              <AlertCircle size={22} />
            </div>
            <p className="text-sm font-semibold text-gray-800">Could not load PDF preview</p>
            <p className="text-xs text-gray-500 max-w-xs">{error}</p>
            <button type="button" onClick={loadPdfPreview}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700">
              <RefreshCw size={14} />
              Try again
            </button>
          </div>
        )}

        <div
          className="relative mx-auto cursor-crosshair"
          style={{ width: displayWidth || '100%', minHeight: loading ? 280 : displayHeight || 280 }}
          onClick={onCanvasClick}
          role="presentation"
        >
          <canvas ref={canvasRef} className="block rounded-lg bg-white shadow-sm max-w-full h-auto mx-auto" />
          {!loading && !error && (
            <div
              className="signature-float rounded-xl border-2 border-dashed border-emerald-500/80 bg-white/5 backdrop-blur-[1px]"
              style={{
                left: screenPos.left,
                top: screenPos.top,
                width: boxScreenW,
                height: boxScreenH,
                minWidth: boxScreenW,
                minHeight: boxScreenH,
              }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onClick={e => e.stopPropagation()}
            >
              <div className="signature-float-inner">
                {signaturePreview}
              </div>
              <div className="pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 rounded-md bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white whitespace-nowrap">
                Drag me
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
