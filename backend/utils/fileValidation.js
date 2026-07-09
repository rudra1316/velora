import { readFileSync } from 'fs'

const SIGNATURES = [
  { mime: 'application/pdf', bytes: [0x25, 0x50, 0x44, 0x46] },
  { mime: 'image/jpeg', bytes: [0xff, 0xd8, 0xff] },
  { mime: 'image/png', bytes: [0x89, 0x50, 0x4e, 0x47] },
  { mime: 'image/gif', bytes: [0x47, 0x49, 0x46, 0x38] },
  { mime: 'image/webp', bytes: [0x52, 0x49, 0x46, 0x46] },
  { mime: 'application/zip', bytes: [0x50, 0x4b, 0x03, 0x04] },
]

const EXT_TO_MIME = {
  '.pdf': 'application/pdf',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.txt': 'text/plain',
  '.csv': 'text/csv',
  '.html': 'text/html',
  '.htm': 'text/html',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
}

function getExtension(filename) {
  const lower = String(filename || '').toLowerCase()
  const dot = lower.lastIndexOf('.')
  return dot >= 0 ? lower.slice(dot) : ''
}

function readHeader(filePath, length = 8) {
  try {
    const buf = readFileSync(filePath)
    return [...buf.slice(0, length)]
  } catch (_) {
    return null
  }
}

function matchesSignature(header, signature) {
  if (!header) return false
  return signature.bytes.every((byte, i) => header[i] === byte)
}

export function validateUploadedFile(file) {
  if (!file?.path) return { valid: false, message: 'No file uploaded' }

  const ext = getExtension(file.originalname)
  const expectedMime = EXT_TO_MIME[ext]
  if (!expectedMime) {
    return { valid: false, message: 'Unsupported file extension' }
  }

  const header = readHeader(file.path)
  const officeZip = ['.docx', '.pptx', '.xlsx'].includes(ext)
  const textLike = ['.txt', '.csv', '.html', '.htm'].includes(ext)

  if (officeZip) {
    if (!matchesSignature(header, SIGNATURES.find(s => s.mime === 'application/zip'))) {
      return { valid: false, message: 'File content does not match its extension' }
    }
    return { valid: true }
  }

  if (textLike) {
    return { valid: true }
  }

  const sig = SIGNATURES.find(s => s.mime === expectedMime)
  if (sig && !matchesSignature(header, sig)) {
    return { valid: false, message: 'File content does not match its extension' }
  }

  return { valid: true }
}

export function validateUploadMiddleware(req, res, next) {
  const files = []
  if (req.file) files.push(req.file)
  if (Array.isArray(req.files)) files.push(...req.files)

  for (const file of files) {
    const check = validateUploadedFile(file)
    if (!check.valid) {
      return res.status(400).json({ message: check.message })
    }
  }
  next()
}
