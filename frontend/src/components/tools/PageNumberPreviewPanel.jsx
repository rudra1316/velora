import { useEffect, useState } from 'react'
import { Loader2, Trash2 } from 'lucide-react'

const PDFJS_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'

async function getPdfJs() {
  const pdfjsLib = await import('pdfjs-dist')
  pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER
  return pdfjsLib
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

const DOT_POSITION_CLASS = {
  'top-left': 'top-[7%] left-[7%]',
  'top-center': 'top-[7%] left-1/2 -translate-x-1/2',
  'top-right': 'top-[7%] right-[7%]',
  'middle-left': 'top-1/2 left-[7%] -translate-y-1/2',
  'center': 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2',
  'middle-right': 'top-1/2 right-[7%] -translate-y-1/2',
  'bottom-left': 'bottom-[7%] left-[7%]',
  'bottom-center': 'bottom-[7%] left-1/2 -translate-x-1/2',
  'bottom-right': 'bottom-[7%] right-[7%]',
}

async function renderPageThumbnail(pdf, pageNum, width = 130) {
  const page = await pdf.getPage(pageNum)
  const base = page.getViewport({ scale: 1 })
  const scale = width / base.width
  const viewport = page.getViewport({ scale })
  const canvas = document.createElement('canvas')
  canvas.width = viewport.width
  canvas.height = viewport.height
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  await page.render({ canvasContext: ctx, viewport }).promise
  return canvas.toDataURL('image/jpeg', 0.82)
}

export default function PageNumberPreviewPanel({
  file,
  position = 'bottom-right',
  pageMode = 'single',
  fromPage = 1,
  toPage = 1,
  onRemove,
}) {
  const [thumbnails, setThumbnails] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!file) {
      setThumbnails([])
      return
    }

    let cancelled = false
    const load = async () => {
      setLoading(true)
      setError('')
      try {
        const pdfjsLib = await getPdfJs()
        const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise
        const start = Math.max(1, Math.min(fromPage, pdf.numPages))
        const end = Math.max(start, Math.min(toPage, pdf.numPages))
        const items = []

        for (let pageNum = start; pageNum <= end; pageNum += 1) {
          const src = await renderPageThumbnail(pdf, pageNum)
          const dotPosition = pageMode === 'facing'
            ? resolveFacingPosition(position, pageNum)
            : position
          items.push({ pageNum, src, dotPosition })
        }

        if (!cancelled) setThumbnails(items)
      } catch (err) {
        if (!cancelled) {
          setError('Could not load page preview')
          setThumbnails([])
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    return () => { cancelled = true }
  }, [file, position, pageMode, fromPage, toPage])

  return (
    <aside className="w-full lg:w-72 xl:w-80 shrink-0">
      <div className="card p-3 sm:p-4 lg:sticky lg:top-4">
        <div className="mb-3 flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2">
          <p className="min-w-0 flex-1 truncate text-sm font-medium text-gray-800" title={file?.name}>
            {file?.name || 'PDF file'}
          </p>
          {onRemove && (
            <button
              type="button"
              onClick={onRemove}
              className="rounded-lg p-1.5 text-gray-400 hover:bg-white hover:text-red-500"
              title="Remove file"
            >
              <Trash2 size={16} />
            </button>
          )}
        </div>

        {loading && (
          <div className="flex flex-col items-center justify-center py-12 text-sm text-gray-500">
            <Loader2 size={22} className="animate-spin text-emerald-600 mb-2" />
            Loading pages…
          </div>
        )}

        {!loading && error && (
          <p className="py-8 text-center text-sm text-gray-500">{error}</p>
        )}

        {!loading && !error && thumbnails.length > 0 && (
          <div className="grid grid-cols-2 gap-2.5 max-h-[calc(100vh-12rem)] overflow-y-auto scrollbar-thin pr-1">
            {thumbnails.map(item => (
              <div
                key={item.pageNum}
                className="relative overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm"
              >
                <img
                  src={item.src}
                  alt={`Page ${item.pageNum}`}
                  className="block h-auto w-full"
                />
                <span
                  className={`pointer-events-none absolute h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-white shadow ${
                    DOT_POSITION_CLASS[item.dotPosition] || DOT_POSITION_CLASS['bottom-right']
                  }`}
                />
                <span className="absolute bottom-1 left-1 rounded bg-black/50 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  {item.pageNum}
                </span>
              </div>
            ))}
          </div>
        )}

        {!loading && !error && thumbnails.length === 0 && (
          <p className="py-8 text-center text-sm text-gray-500">Upload a PDF to preview pages</p>
        )}
      </div>
    </aside>
  )
}
