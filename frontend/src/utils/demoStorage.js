const DEMO_STORAGE_KEY = 'velora_demo_data'

const DEFAULT_DEMO_DATA = {
  sessionActive: false,
  startedAt: null,
  pdfHistory: [],
  resumes: [],
  aiChat: [],
  converterHistory: [],
}

function readDemoData() {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY)
    if (!raw) return { ...DEFAULT_DEMO_DATA }
    return { ...DEFAULT_DEMO_DATA, ...JSON.parse(raw) }
  } catch (_) {
    return { ...DEFAULT_DEMO_DATA }
  }
}

function writeDemoData(data) {
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(data))
  } catch (_) {
    // Ignore quota errors
  }
}

export function activateDemoSession() {
  const data = readDemoData()
  data.sessionActive = true
  if (!data.startedAt) data.startedAt = new Date().toISOString()
  writeDemoData(data)
}

export function isDemoSessionActive() {
  return readDemoData().sessionActive === true
}

export function clearDemoStorage() {
  localStorage.removeItem(DEMO_STORAGE_KEY)
}

export function appendDemoPdfActivity({ operation, fileCount, metadata, tool, filename, files }) {
  const data = readDemoData()
  const entry = {
    id: `demo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    operation: operation || tool,
    tool: tool || operation,
    filename: filename || metadata?.filename || operation,
    files: fileCount ?? files ?? 1,
    fileCount: fileCount ?? files ?? 1,
    metadata: metadata || null,
    createdAt: new Date().toISOString(),
    date: new Date().toISOString(),
  }
  data.pdfHistory.unshift(entry)
  if (data.pdfHistory.length > 50) data.pdfHistory = data.pdfHistory.slice(0, 50)
  writeDemoData(data)
  return entry
}

export function getDemoPdfHistory() {
  return readDemoData().pdfHistory
}

export function getDemoRecentActivity(limit = 8) {
  return readDemoData().pdfHistory.slice(0, limit).map(entry => ({
    id: entry.id,
    operation: entry.operation,
    label: entry.filename || entry.operation,
    createdAt: entry.createdAt || entry.date,
  }))
}

export function getDemoStats() {
  const history = readDemoData().pdfHistory
  const today = new Date().toDateString()
  const docsToday = history.filter(h => new Date(h.createdAt || h.date).toDateString() === today).length
  return {
    totalDocs: history.length,
    docsToday,
    aiRequestsTotal: readDemoData().aiChat.filter(m => m.role === 'user').length,
    recentActivity: getDemoRecentActivity(),
  }
}

export function saveDemoResume({ id, title, data: resumeData }) {
  const store = readDemoData()
  const now = new Date().toISOString()
  const existingIndex = store.resumes.findIndex(r => r.id === id)
  const record = {
    id: id || `demo-resume-${Date.now()}`,
    title: title || 'My Resume',
    data: resumeData,
    updatedAt: now,
  }
  if (existingIndex >= 0) {
    store.resumes[existingIndex] = { ...store.resumes[existingIndex], ...record }
  } else {
    store.resumes.unshift(record)
  }
  if (store.resumes.length > 20) store.resumes = store.resumes.slice(0, 20)
  writeDemoData(store)
  return record
}

export function getDemoResumes() {
  return readDemoData().resumes
}

export function getDemoResume(id) {
  return readDemoData().resumes.find(r => r.id === id) || null
}

export function saveDemoAiChat(messages) {
  const data = readDemoData()
  data.aiChat = Array.isArray(messages) ? messages : []
  writeDemoData(data)
}

export function getDemoAiChat() {
  return readDemoData().aiChat
}

export function appendDemoConverterHistory(entry) {
  const data = readDemoData()
  data.converterHistory.unshift({ ...entry, id: entry.id || Date.now() })
  if (data.converterHistory.length > 8) data.converterHistory = data.converterHistory.slice(0, 8)
  writeDemoData(data)
}

export function getDemoConverterHistory() {
  return readDemoData().converterHistory
}

export function saveDemoResumeDraft(draft) {
  const data = readDemoData()
  data.currentResumeDraft = draft
  writeDemoData(data)
}

export function getDemoResumeDraft() {
  return readDemoData().currentResumeDraft || null
}
