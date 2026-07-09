import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  loadPersonalSignature as fetchPersonalSignature,
  savePersonalSignature as persistPersonalSignature,
} from '../../services/userDataService.js'
import {
  Type, PenLine, Upload, Crown, Stamp, Pencil,
  GripVertical, Award,
} from 'lucide-react'
import SignaturePlacementCanvas from './SignaturePlacementCanvas.jsx'
import CloseButton from '../ui/CloseButton.jsx'

const SIGNATURE_STYLES = [
  { id: 'classic', label: 'Classic Script', fontFamily: 'Georgia, serif', fontStyle: 'italic' },
  { id: 'elegant', label: 'Elegant Flow', fontFamily: '"Great Vibes", cursive', fontSize: '1.35rem' },
  { id: 'modern', label: 'Modern Bold', fontFamily: 'Arial, sans-serif', fontStyle: 'italic', fontWeight: 700 },
  { id: 'formal', label: 'Formal Sign', fontFamily: '"Times New Roman", serif', fontStyle: 'italic', fontWeight: 600 },
  { id: 'handwritten', label: 'Handwritten', fontFamily: '"Caveat", cursive', fontWeight: 700, fontSize: '1.45rem' },
  { id: 'brush', label: 'Brush Style', fontFamily: '"Dancing Script", cursive', fontWeight: 700, fontSize: '1.35rem' },
  { id: 'luxury', label: 'Luxury Script', fontFamily: '"Allura", cursive', fontSize: '1.5rem' },
  { id: 'casual', label: 'Casual Flow', fontFamily: '"Pacifico", cursive', fontSize: '1.1rem' },
  { id: 'professional', label: 'Professional', fontFamily: '"DM Serif Display", serif', fontStyle: 'italic', fontSize: '1.2rem' },
  { id: 'minimal', label: 'Minimal Line', fontFamily: '"Sacramento", cursive', fontSize: '1.55rem' },
  { id: 'bold', label: 'Bold Statement', fontFamily: '"Plus Jakarta Sans", sans-serif', fontWeight: 800, fontStyle: 'italic' },
  { id: 'legal', label: 'Legal Style', fontFamily: '"Times New Roman", serif', fontWeight: 700, letterSpacing: '0.04em' },
]

const QUICK_POSITIONS = [
  { id: 'top-left', label: 'Top Left' },
  { id: 'top-right', label: 'Top Right' },
  { id: 'center', label: 'Center' },
  { id: 'bottom-left', label: 'Bottom Left' },
  { id: 'bottom-right', label: 'Bottom Right' },
  { id: 'bottom-center', label: 'Bottom' },
]

const COLORS = [
  { id: 'black', value: '#111827', label: 'Black' },
  { id: 'red', value: '#dc2626', label: 'Red' },
  { id: 'blue', value: '#2563eb', label: 'Blue' },
  { id: 'green', value: '#16a34a', label: 'Green' },
  { id: 'purple', value: '#7c3aed', label: 'Purple' },
  { id: 'navy', value: '#1e3a8a', label: 'Navy' },
]

function getInitials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return 'AB'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export default function SignatureModal({ open, onClose, onApply, user, defaultName = '', totalPages = 1, pdfFile = null }) {
  const isPremium = true

  const [signatureKind, setSignatureKind] = useState('simple')
  const [activeTab, setActiveTab] = useState('signature')
  const [inputMode, setInputMode] = useState('type')
  const [fullName, setFullName] = useState(defaultName || user?.name || '')
  const [initials, setInitials] = useState(getInitials(defaultName || user?.name || ''))
  const [styleId, setStyleId] = useState('classic')
  const [color, setColor] = useState('#111827')
  const [targetPage, setTargetPage] = useState(1)
  const [signaturePosition, setSignaturePosition] = useState(null)
  const [signatureScale, setSignatureScale] = useState(1)
  const [signatureRotation, setSignatureRotation] = useState(0)
  const [quickPosition, setQuickPosition] = useState(null)
  const [includeDateStamp, setIncludeDateStamp] = useState(true)
  const [companyStampText, setCompanyStampText] = useState('APPROVED')
  const [includeInitials, setIncludeInitials] = useState(true)
  const [includeName, setIncludeName] = useState(false)
  const [uploadPreview, setUploadPreview] = useState(null)
  const [drawing, setDrawing] = useState(false)
  const [drawDataUrl, setDrawDataUrl] = useState(null)

  const canvasRef = useRef(null)
  const drawPathsRef = useRef([])

  useEffect(() => {
    if (!open) return
    setFullName(defaultName || user?.name || '')
    setInitials(getInitials(defaultName || user?.name || ''))
    setTargetPage(1)
    setSignaturePosition(null)
    setSignatureScale(1)
    setSignatureRotation(0)
    setQuickPosition(null)
    if (!isPremium || !user?.id) return
    fetchPersonalSignature().then(saved => {
      if (!saved) return
      if (saved.uploadPreview) setUploadPreview(saved.uploadPreview)
      if (saved.drawDataUrl) setDrawDataUrl(saved.drawDataUrl)
    }).catch(() => {})
  }, [open, defaultName, user, isPremium])

  useEffect(() => {
    if (inputMode === 'draw' && canvasRef.current) {
      const canvas = canvasRef.current
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      if (drawDataUrl) {
        const img = new Image()
        img.onload = () => ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        img.src = drawDataUrl
      }
    }
  }, [inputMode, open, drawDataUrl])

  const selectedStyle = SIGNATURE_STYLES.find(s => s.id === styleId) || SIGNATURE_STYLES[0]

  const previewText = activeTab === 'initials'
    ? initials || getInitials(fullName)
    : activeTab === 'stamp'
      ? companyStampText
      : fullName || 'Your Name'

  const handleNameChange = (value) => {
    setFullName(value)
    if (!initials || initials === getInitials(fullName)) {
      setInitials(getInitials(value))
    }
  }

  const startDraw = (e) => {
    setDrawing(true)
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const rect = canvas.getBoundingClientRect()
    const x = ((e.clientX ?? e.touches?.[0]?.clientX) - rect.left) * (canvas.width / rect.width)
    const y = ((e.clientY ?? e.touches?.[0]?.clientY) - rect.top) * (canvas.height / rect.height)
    drawPathsRef.current = [{ x, y }]
    ctx.strokeStyle = color
    ctx.lineWidth = 2.5
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(x, y)
  }

  const moveDraw = (e) => {
    if (!drawing || !canvasRef.current) return
    e.preventDefault()
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const rect = canvas.getBoundingClientRect()
    const x = ((e.clientX ?? e.touches?.[0]?.clientX) - rect.left) * (canvas.width / rect.width)
    const y = ((e.clientY ?? e.touches?.[0]?.clientY) - rect.top) * (canvas.height / rect.height)
    drawPathsRef.current.push({ x, y })
    ctx.lineTo(x, y)
    ctx.stroke()
  }

  const endDraw = () => {
    if (!drawing || !canvasRef.current) return
    setDrawing(false)
    setDrawDataUrl(canvasRef.current.toDataURL('image/png'))
  }

  const handleUpload = (e) => {
    if (!isPremium) {
      toast.error('Upload signature is a premium feature')
      return
    }
    const file = e.target.files?.[0]
    if (!file || !file.type.startsWith('image/')) {
      toast.error('Upload a PNG or JPG signature image')
      return
    }
    const reader = new FileReader()
    reader.onload = () => setUploadPreview(String(reader.result || ''))
    reader.readAsDataURL(file)
  }

  const savePersonal = async () => {
    if (!isPremium) {
      toast.error('Personal saved signatures are for premium users')
      return
    }
    if (!user?.id) {
      toast.error('Sign in to save your personal signature')
      return
    }
    try {
      await persistPersonalSignature({
        uploadPreview,
        drawDataUrl,
        fullName,
        initials,
        styleId,
        color,
      })
      toast.success('Personal signature saved!')
    } catch (_) {
      toast.error('Could not save signature to your account')
    }
  }

  const pageCount = Math.max(1, Number(totalPages) || 1)
  const safePage = Math.min(Math.max(Number(targetPage) || 1, 1), pageCount)
  const boxHeightPdf = signatureKind === 'digital' ? 96 : 64

  const previewFontSize = activeTab === 'initials'
    ? `calc(${selectedStyle.fontSize || '1rem'} * ${signatureScale * 0.95})`
    : `calc(${selectedStyle.fontSize || '1.05rem'} * ${signatureScale})`

  const signaturePreview = (
    <>
      {inputMode === 'upload' && uploadPreview ? (
        <img src={uploadPreview} alt="" className="max-h-full max-w-full object-contain" style={{ transform: `scale(${signatureScale}) rotate(${signatureRotation}deg)` }} />
      ) : inputMode === 'draw' && drawDataUrl ? (
        <img src={drawDataUrl} alt="" className="max-h-full max-w-full object-contain" style={{ transform: `scale(${signatureScale}) rotate(${signatureRotation}deg)` }} />
      ) : activeTab === 'stamp' ? (
        <span className="text-xs font-bold uppercase tracking-wide text-emerald-700" style={{ transform: `rotate(${signatureRotation - 8}deg) scale(${signatureScale})` }}>
          {(companyStampText || 'APPROVED').slice(0, 18)}
        </span>
      ) : (
        <span style={{
          fontFamily: selectedStyle.fontFamily,
          fontStyle: selectedStyle.fontStyle,
          fontWeight: selectedStyle.fontWeight,
          letterSpacing: selectedStyle.letterSpacing,
          color,
          fontSize: previewFontSize,
          lineHeight: 1.1,
          textAlign: 'center',
          transform: `rotate(${signatureRotation}deg)`,
          display: 'inline-block',
        }}>
          {previewText}
        </span>
      )}
    </>
  )

  const handlePageChange = (page) => {
    setTargetPage(page)
    setSignaturePosition(null)
  }

  const handleQuickPosition = (id) => {
    setQuickPosition(`${id}-${Date.now()}`)
  }

  const handleApply = () => {
    if (signatureKind === 'digital' && !isPremium) {
      toast.error('Digital signature requires a Pro plan')
      return
    }
    if (activeTab === 'stamp' && !isPremium) {
      toast.error('Company stamp requires a premium plan')
      return
    }
    if (inputMode === 'upload' && !uploadPreview) {
      toast.error('Upload your signature image first')
      return
    }
    if (inputMode === 'draw' && !drawDataUrl) {
      toast.error('Draw your signature first')
      return
    }
    if (!fullName.trim() && inputMode === 'type') {
      toast.error('Enter your full name')
      return
    }
    if (pdfFile && !signaturePosition) {
      toast.error('Wait for the page to load, then drag your signature into place')
      return
    }

    onApply({
      signatureKind,
      activeTab,
      inputMode,
      fullName: fullName.trim(),
      initials: initials.trim() || getInitials(fullName),
      styleId,
      color,
      targetPage: safePage,
      positionX: signaturePosition?.x,
      positionY: signaturePosition?.y,
      signatureScale,
      signatureRotation,
      includeDateStamp,
      companyStampText: companyStampText.trim() || 'APPROVED',
      includeInitials,
      includeName,
      drawDataUrl: inputMode === 'draw' ? drawDataUrl : null,
      uploadDataUrl: inputMode === 'upload' ? uploadPreview : null,
    })
    onClose()
  }

  if (!open) return null

  return (
    <AnimatePresence>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="modal-shell"
        onClick={onClose}>
        <motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.96, opacity: 0 }}
          onClick={e => e.stopPropagation()}
          className="modal-panel sm:max-w-4xl">

          {/* Header */}
          <div className="flex items-start justify-between border-b border-gray-100 px-4 py-3 sm:px-5 sm:py-4 shrink-0">
            <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 font-bold sm:h-11 sm:w-11">
                {(fullName || 'U')[0]?.toUpperCase()}
              </div>
              <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-gray-500">Full name</label>
                  <input value={fullName} onChange={e => handleNameChange(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm" placeholder="Rudra Navadiya" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500">Initials</label>
                  <input value={initials} onChange={e => setInitials(e.target.value.toUpperCase())}
                    className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm uppercase" placeholder="RN" />
                </div>
              </div>
            </div>
            <CloseButton onClick={onClose} className="ml-2" />
          </div>

          <div className="overflow-y-auto flex-1 px-4 py-4 sm:px-5 space-y-4 sm:space-y-5">
            {/* Type */}
            <div>
              <p className="mb-2 text-sm font-bold text-gray-800">Type</p>
              <div className="grid grid-cols-2 gap-3">
                <button type="button" onClick={() => setSignatureKind('simple')}
                  className={`rounded-xl border-2 p-4 text-left transition-all ${
                    signatureKind === 'simple' ? 'border-emerald-500 bg-emerald-50' : 'border-gray-200 hover:border-emerald-200'
                  }`}>
                  <PenLine size={22} className={signatureKind === 'simple' ? 'text-emerald-600' : 'text-gray-400'} />
                  <p className="mt-2 text-sm font-bold text-gray-900">Simple Signature</p>
                  <p className="text-xs text-gray-500">Free · Type, draw, or styles</p>
                </button>
                <button type="button" onClick={() => isPremium ? setSignatureKind('digital') : toast.error('Digital signature is premium')}
                  className={`relative rounded-xl border-2 p-4 text-left transition-all ${
                    signatureKind === 'digital' ? 'border-emerald-500 bg-emerald-50' : 'border-gray-200 hover:border-emerald-200'
                  } ${!isPremium ? 'opacity-80' : ''}`}>
                  {!isPremium && <Crown size={14} className="absolute right-3 top-3 text-amber-500" />}
                  <Award size={22} className={signatureKind === 'digital' ? 'text-emerald-600' : 'text-gray-400'} />
                  <p className="mt-2 text-sm font-bold text-gray-900">Digital Signature</p>
                  <p className="text-xs text-gray-500">Premium · Verified-style seal</p>
                </button>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-3 overflow-x-auto border-b border-gray-100 pb-1 scrollbar-none">
              {[
                { id: 'signature', label: 'Signature', icon: PenLine },
                { id: 'initials', label: 'Initials', icon: Type },
                { id: 'stamp', label: 'Company Stamp', icon: Stamp, premium: true },
              ].map(tab => {
                const Icon = tab.icon
                const locked = tab.premium && !isPremium
                return (
                  <button key={tab.id} type="button"
                    onClick={() => locked ? toast.error('Company stamp is premium') : setActiveTab(tab.id)}
                    className={`relative flex items-center gap-2 pb-3 text-sm font-semibold transition-colors ${
                      activeTab === tab.id ? 'text-emerald-700' : 'text-gray-500 hover:text-gray-700'
                    }`}>
                    <Icon size={15} />
                    {tab.label}
                    {tab.premium && !isPremium && <Crown size={12} className="text-amber-500" />}
                    {activeTab === tab.id && <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-emerald-500" />}
                  </button>
                )
              })}
            </div>

            {/* Input modes */}
            {activeTab !== 'stamp' && (
              <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
                <div className="flex flex-col gap-2 border-r border-gray-100 pr-3">
                  {[
                    { id: 'type', icon: Type, label: 'Type' },
                    { id: 'draw', icon: PenLine, label: 'Draw' },
                    { id: 'upload', icon: Upload, label: 'Upload', premium: true },
                  ].map(mode => {
                    const Icon = mode.icon
                    const locked = mode.premium && !isPremium
                    return (
                      <button key={mode.id} type="button" title={mode.label}
                        onClick={() => locked ? toast.error('Upload is premium — save your personal signature') : setInputMode(mode.id)}
                        className={`relative flex h-10 w-10 items-center justify-center rounded-lg border ${
                          inputMode === mode.id ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-gray-200 text-gray-500'
                        }`}>
                        <Icon size={16} />
                        {mode.premium && !isPremium && <Crown size={10} className="absolute -right-1 -top-1 text-amber-500" />}
                      </button>
                    )
                  })}
                </div>

                <div className="flex-1 space-y-3">
                  {inputMode === 'type' && (
                    <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
                      {SIGNATURE_STYLES.map(style => (
                        <label key={style.id}
                          className={`flex cursor-pointer flex-col gap-1 rounded-xl border px-4 py-3 sm:flex-row sm:items-center sm:gap-3 ${
                            styleId === style.id ? 'border-emerald-400 bg-emerald-50' : 'border-gray-200'
                          }`}>
                          <div className="flex items-center gap-3">
                            <input type="radio" name="sigStyle" checked={styleId === style.id}
                              onChange={() => setStyleId(style.id)} className="accent-emerald-600" />
                            <span className="text-[11px] font-bold uppercase tracking-wide text-gray-400 sm:min-w-[92px]">
                              {style.label}
                            </span>
                          </div>
                          <span style={{
                            fontFamily: style.fontFamily,
                            fontStyle: style.fontStyle,
                            fontWeight: style.fontWeight,
                            fontSize: style.fontSize || (activeTab === 'initials' ? '1.5rem' : '1.15rem'),
                            color,
                          }} className="whitespace-nowrap">
                            {activeTab === 'initials' ? (initials || 'RN') : (fullName || 'Your Name')}
                          </span>
                        </label>
                      ))}
                    </div>
                  )}

                  {inputMode === 'draw' && (
                    <div>
                      <canvas ref={canvasRef} width={480} height={140}
                        className="w-full cursor-crosshair rounded-xl border-2 border-dashed border-gray-200 bg-white touch-none"
                        onMouseDown={startDraw} onMouseMove={moveDraw} onMouseUp={endDraw} onMouseLeave={endDraw}
                        onTouchStart={startDraw} onTouchMove={moveDraw} onTouchEnd={endDraw} />
                      <p className="mt-1 text-xs text-gray-500">Draw your signature with mouse or touch.</p>
                    </div>
                  )}

                  {inputMode === 'upload' && isPremium && (
                    <div className="rounded-xl border-2 border-dashed border-gray-200 p-4 text-center">
                      {uploadPreview ? (
                        <img src={uploadPreview} alt="Signature" className="mx-auto max-h-28 object-contain" />
                      ) : (
                        <p className="text-sm text-gray-500">Upload PNG/JPG of your handwritten signature</p>
                      )}
                      <label className="mt-3 inline-block cursor-pointer rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700">
                        Choose Image
                        <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
                      </label>
                    </div>
                  )}

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <p className="mb-2 text-xs font-semibold text-gray-600">Color</p>
                      <div className="flex flex-wrap gap-2">
                        {COLORS.map(c => (
                          <button key={c.id} type="button" title={c.label} onClick={() => setColor(c.value)}
                            className={`h-8 w-8 rounded-full border-2 ${color === c.value ? 'border-gray-800 scale-110' : 'border-transparent'}`}
                            style={{ backgroundColor: c.value }} />
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="mb-2 text-xs font-semibold text-gray-600">Size: {Math.round(signatureScale * 100)}%</p>
                      <input type="range" min="0.6" max="1.8" step="0.05" value={signatureScale}
                        onChange={e => setSignatureScale(Number(e.target.value))}
                        className="w-full accent-emerald-600" />
                    </div>
                    <div className="sm:col-span-2">
                      <p className="mb-2 text-xs font-semibold text-gray-600">Angle: {signatureRotation}°</p>
                      <input type="range" min="-20" max="20" step="1" value={signatureRotation}
                        onChange={e => setSignatureRotation(Number(e.target.value))}
                        className="w-full accent-emerald-600" />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'stamp' && isPremium && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Stamp Text</label>
                <input value={companyStampText} onChange={e => setCompanyStampText(e.target.value)}
                  className="input-field" placeholder="APPROVED" />
                <div className="mt-4 flex h-24 items-center justify-center rounded-xl border-2 border-dashed border-emerald-200 bg-emerald-50">
                  <div className="rounded-full border-4 border-emerald-600 px-8 py-3 text-lg font-bold uppercase tracking-widest text-emerald-700 rotate-[-8deg]">
                    {companyStampText || 'APPROVED'}
                  </div>
                </div>
              </div>
            )}

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-3">
              <div>
                <p className="text-sm font-bold text-gray-800">Place signature on PDF</p>
                <p className="mt-1 text-xs text-gray-500">
                  Drag your signature anywhere, or tap the page to place it. No box clipping on the final PDF.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {QUICK_POSITIONS.map(pos => (
                  <button key={pos.id} type="button" onClick={() => handleQuickPosition(pos.id)}
                    className="rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-emerald-700 hover:bg-emerald-50">
                    {pos.label}
                  </button>
                ))}
              </div>

              <SignaturePlacementCanvas
                pdfFile={pdfFile}
                pageNumber={safePage}
                totalPages={pageCount}
                onPageChange={handlePageChange}
                boxWidthPdf={220}
                boxHeightPdf={boxHeightPdf}
                signatureScale={signatureScale}
                quickPosition={quickPosition}
                onPositionChange={setSignaturePosition}
                signaturePreview={signaturePreview}
              />

              {pageCount > 1 && (
                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-sm font-medium text-gray-700">Jump to page</label>
                  <input type="number" min={1} max={pageCount} value={targetPage}
                    onChange={e => handlePageChange(Math.min(pageCount, Math.max(1, Number(e.target.value) || 1)))}
                    className="input-field max-w-[100px]" />
                </div>
              )}
            </div>

            {/* Fields preview */}
            <div className="space-y-3">
              <p className="text-sm font-bold text-gray-800">Required fields</p>
              <div className="flex items-stretch gap-2 rounded-xl border border-blue-100 bg-blue-50/40 p-3">
                <GripVertical size={16} className="mt-2 shrink-0 text-gray-300" />
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-500 text-white">
                  <PenLine size={16} />
                </div>
                <div className="flex-1 rounded-xl border border-dashed border-gray-300 bg-white px-4 py-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-blue-600">Signature</p>
                  <p style={{
                    fontFamily: selectedStyle.fontFamily,
                    fontStyle: selectedStyle.fontStyle,
                    fontWeight: selectedStyle.fontWeight,
                    color,
                    fontSize: '1.25rem',
                  }}>{previewText}</p>
                </div>
                <button type="button" className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500 text-white">
                  <Pencil size={14} />
                </button>
              </div>

              <p className="text-sm font-bold text-gray-800">Optional fields</p>
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={includeDateStamp} onChange={e => setIncludeDateStamp(e.target.checked)} className="accent-emerald-600" />
                Add signed date under signature
              </label>
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={includeInitials} onChange={e => setIncludeInitials(e.target.checked)} className="accent-emerald-600" />
                Include initials on PDF
              </label>
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={includeName} onChange={e => setIncludeName(e.target.checked)} className="accent-emerald-600" />
                Include printed name on PDF
              </label>
            </div>

            {isPremium && (
              <div className="rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                <p className="flex items-center gap-2 font-semibold"><Crown size={14} /> Premium personal signature</p>
                <p className="mt-1 text-xs opacity-80">Save your draw/upload signature for reuse on any document.</p>
                <button type="button" onClick={savePersonal}
                  className="mt-2 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-600">
                  Save Personal Signature
                </button>
              </div>
            )}

            {!isPremium && (
              <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-600">
                <p className="flex items-center gap-2 font-semibold text-gray-800"><Crown size={14} className="text-amber-500" /> Upgrade for personal signature</p>
                <p className="mt-1 text-xs">Premium users get upload, digital signature, company stamp, and saved personal signatures.</p>
                <Link to="/pricing" className="mt-2 inline-block text-xs font-bold text-emerald-600 hover:underline">View plans →</Link>
              </div>
            )}
          </div>

          <div className="flex justify-end border-t border-gray-100 px-4 py-3 sm:px-5 sm:py-4 shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <button type="button" onClick={handleApply}
              className="w-full sm:w-auto rounded-xl bg-emerald-600 px-6 sm:px-8 py-3 text-sm font-bold text-white hover:bg-emerald-700">
              Place Signature & Download
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}
