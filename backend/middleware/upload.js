import multer from 'multer'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { mkdirSync } from 'fs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const uploadDir = join(__dirname, '..', 'uploads', 'temp')

try {
  mkdirSync(uploadDir, { recursive: true })
} catch (_) {}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const safe = String(file.originalname || 'upload').replace(/[^\w.-]+/g, '_')
    cb(null, `${Date.now()}-${safe}`)
  },
})

const fileFilter = (req, file, cb) => {
  const allowed = [
    'application/pdf',
    'image/jpeg', 'image/png', 'image/webp', 'image/gif',
    'text/plain',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-excel',
    'text/csv',
    'text/html',
  ]
  const ext = (file.originalname || '').toLowerCase()
  const allowedExt = ['.pdf', '.jpg', '.jpeg', '.png', '.webp', '.gif', '.txt', '.csv', '.html', '.htm', '.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx']
  if (allowed.includes(file.mimetype) && allowedExt.some(suffix => ext.endsWith(suffix))) {
    cb(null, true)
  } else {
    cb(new Error(`File type ${file.mimetype || 'unknown'} not supported`), false)
  }
}

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 50 * 1024 * 1024 },
})

export const singleUpload = upload.single('file')
export const multipleUpload = upload.array('files', 20)
