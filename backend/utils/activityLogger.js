import { v4 as uuid } from 'uuid'
import db from '../db/database.js'

const ALLOWED_OPERATIONS = new Set([
  'merge', 'split', 'compress', 'watermark', 'sign', 'rotate', 'reorder', 'delete',
  'unlock', 'protect', 'redact', 'compare',
  'pagenumbers', 'pdf-edit', 'word-to-pdf', 'pdf-to-word', 'excel-to-pdf', 'ppt-to-pdf',
  'image-to-pdf', 'img2pdf', 'imgs2pdf', 'txt2pdf', 'csv2pdf', 'html2pdf',
  'pdf2txt', 'pdf2jpg', 'pdf2png', 'pdf2word', 'pdf2ppt', 'pdf2excel',
  'resume-save', 'resume-download',
])

export async function logDocumentActivity(userId, { operation, fileCount, metadata }) {
  if (!userId || !operation) return null
  const normalized = String(operation).toLowerCase()
  if (!ALLOWED_OPERATIONS.has(normalized)) return null

  return db.documents.create({
    id: uuid(),
    userId,
    operation: normalized,
    fileCount: fileCount ?? null,
    metadata: metadata || null,
    createdAt: new Date().toISOString(),
  })
}
