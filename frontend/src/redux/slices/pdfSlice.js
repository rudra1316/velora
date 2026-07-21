import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import { logout } from './authSlice.js'
import { fetchDocumentHistory, logDocumentActivity } from '../../services/activityService.js'

export const loadPdfHistory = createAsyncThunk('pdf/loadHistory', async () => {
  return fetchDocumentHistory()
})

export const recordPdfActivity = createAsyncThunk(
  'pdf/recordActivity',
  async ({ operation, fileCount, metadata, tool, filename, files }) => {
    const op = operation || tool
    const doc = await logDocumentActivity(op, {
      fileCount: fileCount ?? files,
      metadata: metadata || (filename ? { filename, tool: tool || operation } : null),
      tool,
    })
    return {
      id: doc?.id || Date.now(),
      operation: op,
      filename,
      files,
      date: doc?.createdAt || new Date().toISOString(),
    }
  }
)

const pdfSlice = createSlice({
  name: 'pdf',
  initialState: {
    files: [],
    processing: false,
    result: null,
    history: [],
    historyLoaded: false,
  },
  reducers: {
    setFiles(state, action) { state.files = action.payload },
    addFile(state, action) { state.files.push(action.payload) },
    removeFile(state, action) { state.files = state.files.filter((_, i) => i !== action.payload) },
    clearFiles(state) { state.files = [] },
    setProcessing(state, action) { state.processing = action.payload },
    setResult(state, action) { state.result = action.payload },
    clearHistory(state) {
      state.history = []
      state.historyLoaded = false
    },
  },
  extraReducers(builder) {
    builder
      .addCase(loadPdfHistory.fulfilled, (state, action) => {
        state.history = action.payload.map(doc => ({
          id: doc.id,
          tool: doc.operation,
          operation: doc.operation,
          filename: doc.metadata?.filename || doc.operation,
          files: doc.fileCount,
          date: doc.createdAt,
        }))
        state.historyLoaded = true
      })
      .addCase(recordPdfActivity.fulfilled, (state, action) => {
        if (!action.payload) return
        state.history.unshift(action.payload)
        if (state.history.length > 50) state.history = state.history.slice(0, 50)
      })
      .addCase(logout, (state) => {
        state.history = []
        state.historyLoaded = false
      })
  },
})

export const { setFiles, addFile, removeFile, clearFiles, setProcessing, setResult, clearHistory } = pdfSlice.actions
export default pdfSlice.reducer
