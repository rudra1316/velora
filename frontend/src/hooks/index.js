import { useState, useCallback, useRef } from 'react'
import toast from 'react-hot-toast'
import api from '../services/api.js'
import { getUserErrorMessage } from '../utils/userError.js'

// ── Generic API hook ─────────────────────────────────────
export function useApi() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const execute = useCallback(async (fn) => {
    setLoading(true)
    setError(null)
    try {
      const result = await fn()
      return result
    } catch (err) {
      const msg = getUserErrorMessage(err)
      setError(msg)
      throw err
    } finally {
      setLoading(false)
    }
  }, [])

  return { loading, error, execute }
}

// ── File upload with progress ────────────────────────────
export function useFileUpload() {
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState(null)
  const abortRef = useRef(null)

  const upload = useCallback(async (endpoint, files, extraData = {}) => {
    setUploading(true)
    setProgress(0)
    setResult(null)

    const form = new FormData()
    if (Array.isArray(files)) {
      files.forEach(f => form.append('files', f))
    } else {
      form.append('file', files)
    }
    Object.entries(extraData).forEach(([k, v]) => form.append(k, v))

    const ctrl = new AbortController()
    abortRef.current = ctrl

    try {
      const res = await api.post(endpoint, form, {
        signal: ctrl.signal,
        responseType: 'blob',
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: e => {
          if (e.total) setProgress(Math.round((e.loaded / e.total) * 100))
        },
      })

      const blob = new Blob([res.data], { type: 'application/pdf' })
      setResult(blob)
      return blob
    } catch (err) {
      if (err.name !== 'CanceledError') {
        const msg = getUserErrorMessage(err, 'upload')
        toast.error(msg)
        throw err
      }
    } finally {
      setUploading(false)
    }
  }, [])

  const cancel = () => abortRef.current?.abort()

  return { uploading, progress, result, upload, cancel }
}

// ── Drag & drop file handler ─────────────────────────────
export function useFileDrop(options = {}) {
  const { accept = ['application/pdf'], maxSize = 50 * 1024 * 1024, multiple = true } = options
  const [files, setFiles] = useState([])
  const [dragOver, setDragOver] = useState(false)

  const addFiles = useCallback((newFiles) => {
    const valid = Array.from(newFiles).filter(f => {
      if (!accept.includes(f.type) && !accept.some(a => f.name.endsWith(a.replace('*', '')))) {
        toast.error(`${f.name}: unsupported format`)
        return false
      }
      if (f.size > maxSize) {
        toast.error(`${f.name}: exceeds ${maxSize / 1024 / 1024}MB limit`)
        return false
      }
      return true
    })
    setFiles(prev => multiple ? [...prev, ...valid] : valid.slice(0, 1))
  }, [accept, maxSize, multiple])

  const removeFile = (i) => setFiles(prev => prev.filter((_, idx) => idx !== i))
  const clearFiles = () => setFiles([])

  const dragProps = {
    onDragOver: e => { e.preventDefault(); setDragOver(true) },
    onDragLeave: () => setDragOver(false),
    onDrop: e => { e.preventDefault(); setDragOver(false); addFiles(e.dataTransfer.files) },
  }

  return { files, dragOver, dragProps, addFiles, removeFile, clearFiles }
}

// ── Local storage state ──────────────────────────────────
export function useLocalStorage(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      const stored = localStorage.getItem(key)
      return stored ? JSON.parse(stored) : initial
    } catch { return initial }
  })

  const set = useCallback((val) => {
    setValue(val)
    try { localStorage.setItem(key, JSON.stringify(val)) } catch (_) {}
  }, [key])

  return [value, set]
}
