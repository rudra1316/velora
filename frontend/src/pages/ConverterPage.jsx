import { useState, useCallback, useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useDropzone } from 'react-dropzone'
import { motion, AnimatePresence } from 'framer-motion'
import DashboardLayout from '../components/layout/DashboardLayout.jsx'
import {
  Upload, ArrowRight, FileText, Loader2, Download, CheckCircle2, X,
  FileImage, BookOpen, Presentation, Files,
  Table2, FileCode, ImageIcon, Zap,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { runConversion, downloadBytes } from '../utils/converterEngine.js'
import api from '../services/api.js'
import { getUserErrorMessage, sanitizeUserMessage } from '../utils/userError.js'
import { logDocumentActivity, fetchDocumentHistory } from '../services/activityService.js'
import { useSelector } from 'react-redux'
import useAuthPrompt from '../hooks/useAuthPrompt.jsx'
import { isLoggedInSession, isDemoUser } from '../utils/authSession.js'
import { appendDemoConverterHistory, getDemoConverterHistory } from '../utils/demoStorage.js'

const conversions = [
  { id: 'img2pdf', from: 'JPG', to: 'PDF', icon: FileImage, color: 'sky', accept: { 'image/jpeg': ['.jpg', '.jpeg'], 'image/jpg': ['.jpg', '.jpeg'] }, engine: 'browser' },
  { id: 'img2pdf', from: 'PNG', to: 'PDF', icon: FileImage, color: 'cyan', accept: { 'image/png': ['.png'] }, engine: 'browser' },
  { id: 'img2pdf', from: 'WebP', to: 'PDF', icon: FileImage, color: 'teal', accept: { 'image/webp': ['.webp'] }, engine: 'browser' },
  { id: 'img2pdf', from: 'GIF', to: 'PDF', icon: FileImage, color: 'violet', accept: { 'image/gif': ['.gif'] }, engine: 'browser' },
  { id: 'imgs2pdf', from: 'Multi Image', to: 'PDF', icon: Files, color: 'amber', accept: { 'image/*': ['.jpg', '.jpeg', '.png', '.webp', '.gif'] }, multi: true, engine: 'browser' },
  { id: 'csv2pdf', from: 'CSV', to: 'PDF', icon: Table2, color: 'lime', accept: { 'text/csv': ['.csv'], 'application/vnd.ms-excel': ['.csv'], 'text/plain': ['.csv'], 'application/csv': ['.csv'] }, engine: 'browser' },
  { id: 'html2pdf', from: 'HTML', to: 'PDF', icon: FileCode, color: 'pink', accept: { 'text/html': ['.html', '.htm'], 'text/plain': ['.html', '.htm'] }, engine: 'browser' },
  { id: 'pdf2jpg', from: 'PDF', to: 'JPG', icon: ImageIcon, color: 'orange', accept: { 'application/pdf': ['.pdf'] }, engine: 'browser', hasOptions: true },
  { id: 'pdf2png', from: 'PDF', to: 'PNG', icon: ImageIcon, color: 'indigo', accept: { 'application/pdf': ['.pdf'] }, engine: 'browser', hasOptions: true },
  { id: 'pdf2word', from: 'PDF', to: 'Word', icon: BookOpen, color: 'green', accept: { 'application/pdf': ['.pdf'] }, engine: 'browser' },
  { id: 'pdf2ppt', from: 'PDF', to: 'PowerPoint', icon: Presentation, color: 'purple', accept: { 'application/pdf': ['.pdf'] }, engine: 'browser' },
  { id: 'pdf2excel', from: 'PDF', to: 'Excel (CSV)', icon: Table2, color: 'emerald', accept: { 'application/pdf': ['.pdf'] }, engine: 'browser' },
  { id: 'word2pdf', from: 'Word', to: 'PDF', icon: BookOpen, color: 'blue', accept: { 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'], 'application/octet-stream': ['.docx'] }, engine: 'browser' },
  { id: 'ppt2pdf', from: 'PowerPoint', to: 'PDF', icon: Presentation, color: 'orange', accept: { 'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['.pptx'], 'application/octet-stream': ['.pptx'] }, engine: 'browser' },
  { id: 'excel2pdf', from: 'Excel', to: 'PDF', icon: Table2, color: 'green', accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'], 'application/octet-stream': ['.xlsx'] }, engine: 'browser' },
]

const iconStyles = {
  sky: 'bg-sky-50 text-sky-600 ring-sky-100',
  cyan: 'bg-cyan-50 text-cyan-600 ring-cyan-100',
  teal: 'bg-teal-50 text-teal-600 ring-teal-100',
  violet: 'bg-violet-50 text-violet-600 ring-violet-100',
  blue: 'bg-blue-50 text-blue-600 ring-blue-100',
  orange: 'bg-orange-50 text-orange-600 ring-orange-100',
  green: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
  indigo: 'bg-indigo-50 text-indigo-600 ring-indigo-100',
  amber: 'bg-amber-50 text-amber-600 ring-amber-100',
  lime: 'bg-lime-50 text-lime-600 ring-lime-100',
  pink: 'bg-pink-50 text-pink-600 ring-pink-100',
  purple: 'bg-purple-50 text-purple-600 ring-purple-100',
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
}

const CONVERSION_TIMEOUT_MS = {
  word2pdf: 300000,
  ppt2pdf: 300000,
  excel2pdf: 300000,
  pdf2word: 300000,
  default: 180000,
}

function conversionTimeoutMessage(selectedId) {
  if (selectedId === 'excel2pdf') {
    return 'Conversion took too long. Try a smaller spreadsheet or fewer rows.'
  }
  if (selectedId === 'word2pdf' || selectedId === 'ppt2pdf') {
    return 'Conversion took too long. For large documents, ensure LibreOffice is installed on the server, or try a shorter file.'
  }
  return 'Conversion took too long. Try a smaller file or fewer pages.'
}

function formatBytes(bytes) {
  const b = Number(bytes) || 0
  if (b >= 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(2)} MB`
  return `${(b / 1024).toFixed(1)} KB`
}

function isImageToPdfConversion(conv) {
  return conv?.id === 'img2pdf' || conv?.id === 'imgs2pdf'
}

function OrientationIcon({ landscape }) {
  return (
    <div className={`mx-auto mb-1.5 rounded-sm border-2 border-current ${landscape ? 'h-4 w-7' : 'h-7 w-4'}`} />
  )
}

function MarginIcon({ type }) {
  if (type === 'none') {
    return (
      <div className="mx-auto mb-1.5 flex h-9 w-9 items-center justify-center rounded bg-current/15">
        <div className="h-5 w-5 rounded-sm bg-current" />
      </div>
    )
  }
  if (type === 'small') {
    return (
      <div className="mx-auto mb-1.5 flex h-9 w-9 items-center justify-center rounded border border-dashed border-current/50 p-1.5">
        <div className="h-full w-full rounded-sm bg-current/70" />
      </div>
    )
  }
  return (
    <div className="mx-auto mb-1.5 flex h-9 w-9 items-center justify-center rounded border-2 border-current/40 p-2">
      <div className="h-full w-full rounded-sm bg-current/60" />
    </div>
  )
}

function ImageToPdfOptions({
  orientation, setOrientation,
  pageSize, setPageSize,
  margin, setMargin,
  mergeImages, setMergeImages,
  showMerge = true,
}) {
  const optionBtn = (active) =>
    `flex flex-1 flex-col items-center justify-center rounded-xl px-3 py-3 text-xs font-semibold transition-all ${
      active
        ? 'border-2 border-rose-500 bg-white text-rose-500 shadow-sm'
        : 'border border-transparent bg-gray-50 text-gray-400 hover:bg-gray-100'
    }`

  return (
    <div className="mb-4 space-y-4">
      <div>
        <label className="mb-2 block text-sm font-bold text-gray-800">Page orientation</label>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => setOrientation('portrait')} className={optionBtn(orientation === 'portrait')}>
            <OrientationIcon landscape={false} />
            Portrait
          </button>
          <button type="button" onClick={() => setOrientation('landscape')} className={optionBtn(orientation === 'landscape')}>
            <OrientationIcon landscape />
            Landscape
          </button>
        </div>
      </div>

      <div>
        <label className="mb-2 block text-sm font-bold text-gray-800">Page size</label>
        <select
          value={pageSize}
          onChange={e => setPageSize(e.target.value)}
          className="input-field w-full py-2.5 text-sm"
        >
          <option value="a4">A4 (210 × 297 mm)</option>
          <option value="letter">Letter (8.5 × 11 in)</option>
          <option value="legal">Legal (8.5 × 14 in)</option>
          <option value="fit">Fit to image</option>
        </select>
      </div>

      <div>
        <label className="mb-2 block text-sm font-bold text-gray-800">Margin</label>
        <div className="grid grid-cols-3 gap-2">
          <button type="button" onClick={() => setMargin('none')} className={optionBtn(margin === 'none')}>
            <MarginIcon type="none" />
            No margin
          </button>
          <button type="button" onClick={() => setMargin('small')} className={optionBtn(margin === 'small')}>
            <MarginIcon type="small" />
            Small
          </button>
          <button type="button" onClick={() => setMargin('big')} className={optionBtn(margin === 'big')}>
            <MarginIcon type="big" />
            Big
          </button>
        </div>
      </div>

      {showMerge && (
        <label className="flex cursor-pointer items-center gap-2.5">
          <input
            type="checkbox"
            checked={mergeImages}
            onChange={e => setMergeImages(e.target.checked)}
            className="h-5 w-5 rounded border-gray-300 text-emerald-600 accent-emerald-600 focus:ring-emerald-500"
          />
          <span className="text-sm text-gray-700">Merge all images in one PDF file</span>
        </label>
      )}
    </div>
  )
}

function ConversionCard({ conv, onSelect, active }) {
  const Icon = conv.icon

  return (
    <motion.button whileHover={{ y: -3 }} whileTap={{ scale: 0.98 }}
      onClick={() => onSelect(conv)}
      className={`group relative w-full min-h-[190px] overflow-hidden rounded-2xl border bg-white p-4 sm:p-5 text-left shadow-card transition-all duration-300 ${
        active ? 'border-emerald-400 shadow-glow-sm ring-4 ring-emerald-100' : 'border-gray-100 hover:border-emerald-200'
      }`}>
      <div className="mb-4 flex items-start justify-between gap-2">
        <div className={`flex h-11 w-11 items-center justify-center rounded-2xl ring-1 ring-inset ${iconStyles[conv.color] || iconStyles.green}`}>
          <Icon size={22} strokeWidth={2.2} />
        </div>
        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700">
          Browser
        </span>
      </div>
      <div className="flex min-w-0 items-center gap-1.5 text-xs sm:text-sm">
        <span className="rounded-lg bg-gray-100 px-2 py-1 font-semibold text-gray-900 truncate">{conv.from}</span>
        <ArrowRight size={12} className="shrink-0 text-emerald-500" />
        <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 font-semibold text-emerald-700 truncate">{conv.to}</span>
      </div>
      <p className="mt-2 text-xs sm:text-sm text-gray-600 line-clamp-2">
        {conv.from} → {conv.to} conversion
      </p>
    </motion.button>
  )
}

function LiveProgress({ progress, processing }) {
  if (!processing && !progress) return null
  const pct = progress?.percent ?? 0
  return (
    <div className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
      <div className="flex items-center justify-between gap-2 mb-2">
        <p className="text-sm font-semibold text-emerald-800 flex items-center gap-2">
          {processing ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
          {progress?.label || 'Processing…'}
        </p>
        <span className="text-xs font-bold text-emerald-700">{pct}%</span>
      </div>
      <div className="progress-bar h-2.5">
        <motion.div className="progress-fill" initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.3 }} />
      </div>
      <p className="mt-2 text-[11px] text-gray-500 capitalize">{progress?.step || 'working'} · real-time</p>
    </div>
  )
}

export default function ConverterPage() {
  const { user, token } = useSelector(s => s.auth)
  const isLoggedIn = isLoggedInSession(token, user)
  const isDemo = isDemoUser(user)
  const { promptAuthIfDemo } = useAuthPrompt()
  const [searchParams, setSearchParams] = useSearchParams()
  const [selected, setSelected] = useState(null)
  const [files, setFiles] = useState([])
  const [processing, setProcessing] = useState(false)
  const [progress, setProgress] = useState(null)
  const [result, setResult] = useState(null)
  const [pageSize, setPageSize] = useState('a4')
  const [orientation, setOrientation] = useState('portrait')
  const [margin, setMargin] = useState('none')
  const [mergeImages, setMergeImages] = useState(true)
  const [pagesMode, setPagesMode] = useState('all')
  const [imageScale, setImageScale] = useState(2)
  const [history, setHistory] = useState([])
  const [conversionError, setConversionError] = useState(null)
  const uploadRef = useRef(null)
  const deepLinked = Boolean(searchParams.get('from') && searchParams.get('to'))

  useEffect(() => {
    if (isDemo) {
      setHistory(getDemoConverterHistory())
      return
    }
    if (!isLoggedIn) {
      setHistory([])
      return
    }
    fetchDocumentHistory(8).then(docs => {
      setHistory(docs
        .filter(doc => doc.operation?.includes('pdf') || doc.operation?.includes('2'))
        .slice(0, 8)
        .map(doc => ({
          id: doc.id,
          from: doc.metadata?.from || doc.operation,
          to: doc.metadata?.to || 'file',
          filename: doc.metadata?.filename || doc.operation,
          size: doc.metadata?.size || 0,
          engine: doc.metadata?.engine || 'browser',
          at: new Date(doc.createdAt).toLocaleTimeString(),
        })))
    }).catch(() => {})
  }, [isDemo, isLoggedIn, user?.id])

  useEffect(() => {
    const from = searchParams.get('from')
    const to = searchParams.get('to')
    if (!from || !to) return
    const decodedTo = decodeURIComponent(to)
    const match = conversions.find(c => c.from === from && c.to === decodedTo)
    if (match) {
      setSelected(match)
      setFiles([])
      setResult(null)
      setProgress(null)
      window.setTimeout(() => {
        uploadRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 120)
    }
  }, [searchParams])

  const clearSelection = () => {
    setSelected(null)
    setFiles([])
    setResult(null)
    setProgress(null)
    setSearchParams({})
  }

  const onDrop = useCallback((accepted) => {
    setFiles(accepted)
    setResult(null)
    setProgress(null)
    setConversionError(null)
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: selected?.multi || (selected?.id === 'img2pdf' && mergeImages),
    accept: selected?.accept,
  })

  const handleConvert = async () => {
    if (!selected) { toast.error('Select a conversion type first'); return }
    if (!files.length) { toast.error('Please upload a file first'); return }
    if (promptAuthIfDemo(runConvert)) return
    await runConvert()
  }

  const runConvert = async () => {
    setProcessing(true)
    setResult(null)
    setConversionError(null)
    setProgress({ step: 'start', percent: 5, label: 'Starting conversion…' })

    try {
      const onProgress = (p) => setProgress(prev => ({ ...prev, ...p }))
      const browserOpts = {
        pageSize,
        pagesMode,
        imageScale,
        orientation,
        margin,
        mergeImages,
      }
      const conversionPromise = runConversion(selected.id, files, browserOpts, onProgress, api)
      const timeoutMs = CONVERSION_TIMEOUT_MS[selected.id] || CONVERSION_TIMEOUT_MS.default
      const output = await Promise.race([
        conversionPromise,
        new Promise((_, reject) => {
          window.setTimeout(
            () => reject(new Error(conversionTimeoutMessage(selected.id))),
            timeoutMs,
          )
        }),
      ])

      if (output.bytes && !output.downloaded) {
        downloadBytes(output.bytes, output.filename, output.mime)
      }

      setResult(output)
      const historyEntry = {
        id: Date.now(),
        from: selected.from,
        to: selected.to,
        filename: output.filename,
        size: output.size,
        engine: output.engine || 'browser',
        at: new Date().toLocaleTimeString(),
      }
      setHistory(prev => {
        const next = [historyEntry, ...prev].slice(0, 8)
        if (isDemo) appendDemoConverterHistory(historyEntry)
        return next
      })
      if (isLoggedIn) {
        await logDocumentActivity(selected.id, {
          fileCount: files.length,
          metadata: {
            from: selected.from,
            to: selected.to,
            filename: output.filename,
            size: output.size,
            engine: output.engine || 'browser',
          },
        })
      }
      toast.success('Converted & downloaded!')
    } catch (err) {
      let message = getUserErrorMessage(err, 'conversion')
      if (/font|unicode|character|glyph/i.test(String(err?.message || ''))) {
        message = getUserErrorMessage(err, 'conversionUnicode')
      }
      if (err.response?.data instanceof Blob) {
        try {
          const text = await err.response.data.text()
          const parsed = JSON.parse(text)
          message = sanitizeUserMessage(parsed.message, message)
        } catch (_) {}
      }
      toast.error(message)
      setConversionError(message)
      setProgress(null)
    } finally {
      setProcessing(false)
    }
  }

  const handleDownloadAgain = () => {
    if (!result?.bytes) return
    if (promptAuthIfDemo(() => downloadBytes(result.bytes, result.filename, result.mime))) return
    downloadBytes(result.bytes, result.filename, result.mime)
    toast.success('Download started')
  }

  return (
    <DashboardLayout title="File Converter" subtitle={`${conversions.length} formats · 100% browser · no LibreOffice needed`}>
      <div className="page-shell w-full">
        {/* Live status bar */}
        <div className="mb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-gray-100 bg-white px-4 py-3 shadow-sm">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white">
              <FileText size={20} />
            </div>
            <div className="min-w-0">
              <p className="font-bold text-gray-900 text-sm sm:text-base truncate">Velora Converter</p>
              <p className="text-xs text-gray-500">{conversions.length} conversion tools · private browser engine</p>
            </div>
          </div>
        </div>

        {/* Format grid — hidden when opened from Convert PDF menu */}
        {!deepLinked && (
          <div className="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 mb-6">
            {conversions.map(conv => (
              <ConversionCard
                key={`${conv.id}-${conv.from}`}
                conv={conv}
                active={selected?.id === conv.id && selected?.from === conv.from}
                onSelect={(c) => {
                  setSelected(c)
                  setFiles([])
                  setResult(null)
                  setProgress(null)
                  setSearchParams({ from: c.from, to: c.to })
                }}
              />
            ))}
          </div>
        )}

        <AnimatePresence mode="wait">
          {selected && (
            <motion.div
              ref={uploadRef}
              key={selected.id + selected.from}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="card p-4 sm:p-6 w-full max-w-2xl mx-auto"
            >
              {deepLinked && (
                <button
                  type="button"
                  onClick={clearSelection}
                  className="mb-3 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                >
                  ← All conversion tools
                </button>
              )}
              <div className="flex flex-wrap items-center gap-3 mb-4">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-gray-800 bg-gray-100 px-3 py-1.5 rounded-xl text-sm">{selected.from}</span>
                  <ArrowRight size={16} className="text-emerald-500" />
                  <span className="font-semibold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200 text-sm">{selected.to}</span>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-1 text-[11px] font-semibold text-gray-600">
                  <Zap size={10} />
                  Instant browser
                </span>
                <button type="button" onClick={clearSelection}
                  className="ml-auto rounded-lg p-2 text-gray-400 hover:bg-gray-100">
                  <X size={16} />
                </button>
              </div>

              {selected.id === 'pdf2word' && (
                <div className="mb-4 rounded-xl border border-emerald-100 bg-emerald-50/70 p-3 text-sm text-emerald-900">
                  <p className="font-semibold">Scanned PDF OCR</p>
                  <p className="mt-1 text-xs text-emerald-800/85">
                    OCR runs automatically when little text is detected, so scanned PDFs convert to editable Word documents.
                  </p>
                </div>
              )}

              {selected.hasOptions && (
                <div className="mb-4 grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-gray-100 bg-gray-50 p-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Pages to export</label>
                    <select value={pagesMode} onChange={e => setPagesMode(e.target.value)} className="input-field py-2 text-sm">
                      <option value="all">All pages (ZIP if multiple)</option>
                      <option value="first">First page only</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Image quality: {imageScale}x</label>
                    <input type="range" min={1} max={3} step={0.5} value={imageScale} onChange={e => setImageScale(Number(e.target.value))}
                      className="w-full accent-emerald-600" />
                  </div>
                </div>
              )}

              {isImageToPdfConversion(selected) && (
                <ImageToPdfOptions
                  orientation={orientation}
                  setOrientation={setOrientation}
                  pageSize={pageSize}
                  setPageSize={setPageSize}
                  margin={margin}
                  setMargin={setMargin}
                  mergeImages={mergeImages}
                  setMergeImages={(value) => {
                    setMergeImages(value)
                    if (!value && files.length > 1) setFiles([files[0]])
                  }}
                  showMerge={selected.id === 'img2pdf'}
                />
              )}

              {['csv2pdf', 'html2pdf', 'imgs2pdf', 'word2pdf', 'excel2pdf'].includes(selected.id) && (
                <div className="mb-4">
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Page size</label>
                  <select value={pageSize} onChange={e => setPageSize(e.target.value)} className="input-field py-2 text-sm max-w-xs">
                    <option value="a4">A4</option>
                    <option value="letter">Letter</option>
                    <option value="fit">Fit to content</option>
                  </select>
                </div>
              )}

              <div {...getRootProps()} className={`drop-zone py-8 sm:py-10 ${isDragActive ? 'active' : ''}`}>
                <input {...getInputProps()} />
                <Upload size={28} className="text-emerald-400 mx-auto mb-2" />
                <p className="text-sm sm:text-base font-semibold text-gray-800">
                  {isDragActive
                    ? 'Drop here!'
                    : `Upload ${selected.from} file${(selected.multi || (selected.id === 'img2pdf' && mergeImages)) ? 's' : ''}`}
                </p>
                <p className="text-xs sm:text-sm text-gray-500 mt-1">Drag & drop or tap to browse</p>
              </div>

              {files.length > 0 && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4 space-y-2">
                  {files.map((f, i) => (
                    <div key={i} className="flex items-center gap-3 p-3 bg-emerald-50 rounded-xl border border-emerald-100">
                      <FileText size={16} className="text-emerald-600 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-800 truncate">{f.name}</p>
                        <p className="text-xs text-gray-400">{formatBytes(f.size)}</p>
                      </div>
                      <CheckCircle2 size={16} className="text-emerald-500 shrink-0" />
                    </div>
                  ))}

                  <LiveProgress progress={progress} processing={processing} />

                  {conversionError && (
                    <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                      <p className="font-semibold">Conversion failed</p>
                      <p className="mt-1 text-xs leading-relaxed">{conversionError}</p>
                    </div>
                  )}

                  <button type="button" onClick={handleConvert} disabled={processing}
                    className="w-full btn-primary justify-center py-3 mt-2 rounded-xl disabled:opacity-60">
                    {processing
                      ? <><Loader2 size={15} className="animate-spin" /> Converting…</>
                      : <><Download size={15} /> Convert & Download</>}
                  </button>
                </motion.div>
              )}

              {result && !processing && (
                <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }}
                  className="mt-4 flex flex-col sm:flex-row sm:items-center gap-3 p-4 bg-emerald-50 rounded-xl border border-emerald-200">
                  <CheckCircle2 size={20} className="text-emerald-500 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-emerald-800">Conversion complete!</p>
                    <p className="text-xs text-gray-500 truncate">{result.filename} · {formatBytes(result.size)}</p>
                  </div>
                  {result.bytes && (
                    <button type="button" onClick={handleDownloadAgain}
                      className="btn-secondary text-xs py-2 px-3 shrink-0 justify-center">
                      <Download size={14} /> Download again
                    </button>
                  )}
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {!selected && !deepLinked && (
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="card-green rounded-2xl p-5">
              <h3 className="font-bold text-emerald-800 mb-2 text-sm">How it works</h3>
              <ul className="text-sm text-gray-600 space-y-2 leading-relaxed">
                <li>• <strong>100% browser</strong> — All {conversions.length} conversions run inside Velora in your browser</li>
                <li>• <strong>Private</strong> — Files stay on your device, no LibreOffice install needed</li>
                <li>• <strong>Office formats</strong> — Use .docx, .pptx, and .xlsx for Word, PowerPoint, and Excel conversions</li>
                <li>• Live progress bar updates in real time during every conversion</li>
              </ul>
            </div>

            {history.length > 0 && (
              <div className="card p-5">
                <h3 className="font-bold text-gray-900 mb-3 text-sm">Recent conversions</h3>
                <div className="space-y-2 max-h-48 overflow-y-auto scrollbar-thin">
                  {history.map(h => (
                    <div key={h.id} className="flex items-center justify-between gap-2 rounded-lg bg-gray-50 px-3 py-2 text-xs">
                      <span className="font-medium text-gray-700 truncate">{h.from} → {h.to}</span>
                      <span className="text-gray-400 shrink-0">{h.at}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
