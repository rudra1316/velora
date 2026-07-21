import api from './api.js'
import { notifyUserActivity } from './statsSync.js'
import { appendDemoPdfActivity, getDemoPdfHistory, isDemoSessionActive } from '../utils/demoStorage.js'

export async function logDocumentActivity(operation, options = {}) {
  if (isDemoSessionActive()) {
    return appendDemoPdfActivity({
      operation,
      fileCount: options.fileCount ?? null,
      metadata: options.metadata ?? null,
      tool: options.tool,
      filename: options.metadata?.filename,
      files: options.fileCount,
    })
  }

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
  if (isDemoSessionActive()) {
    return getDemoPdfHistory().slice(0, limit)
  }

  try {
    const res = await api.get('/pdf/history')
    return res.data.documents || []
  } catch (_) {
    return []
  }
}
