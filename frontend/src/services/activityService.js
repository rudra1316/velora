import api from './api.js'
import { notifyUserActivity } from './statsSync.js'

export async function logDocumentActivity(operation, options = {}) {
  try {
    const res = await api.post('/pdf/log', {
      operation,
      fileCount: options.fileCount ?? null,
      metadata: options.metadata ?? null,
    })
    notifyUserActivity({ operation, kind: options.kind || 'document' })
    return res.data.document
  } catch (_) {
    return null
  }
}

export async function fetchDocumentHistory(limit = 50) {
  try {
    const res = await api.get('/pdf/history')
    return res.data.documents || []
  } catch (_) {
    return []
  }
}
