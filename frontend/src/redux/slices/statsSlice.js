import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import api from '../../services/api.js'
import { logout } from './authSlice.js'

const OPERATION_LABELS = {
  merge: 'Merged PDFs',
  split: 'Split PDF',
  compress: 'Compressed PDF',
  watermark: 'Added watermark',
  rotate: 'Rotated PDF',
  pagenumbers: 'Added page numbers',
  sign: 'Signed PDF',
  unlock: 'Unlocked PDF',
  protect: 'Protected PDF',
  redact: 'Redacted PDF',
  compare: 'Compared PDFs',
  reorder: 'Reordered PDF pages',
  delete: 'Deleted PDF pages',
  'pdf-edit': 'Edited PDF',
  'resume-save': 'Saved resume',
  'resume-download': 'Downloaded resume PDF',
}

function emptyStats(plan = 'free') {
  return {
    totalDocs: 0,
    docsToday: 0,
    docsThisWeek: 0,
    aiRequestsTotal: 0,
    aiRequestsToday: 0,
    aiRequestsWeek: 0,
    timeSavedMinutesWeek: 0,
    storageUsedBytes: 0,
    storageLimitBytes: 2 * 1024 ** 3,
    totalResumes: 0,
    plan,
  }
}

export const fetchUserStats = createAsyncThunk(
  'stats/fetchUserStats',
  async (options = {}, { rejectWithValue }) => {
    try {
      const res = await api.get('/user/stats')
      return {
        stats: res.data.stats,
        recentActivity: res.data.recentActivity || [],
      }
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || 'Failed to load stats')
    }
  },
  {
    condition: (_, { getState }) => {
      const { token, user } = getState().auth
      return Boolean(token && user?.id)
    },
  }
)

const statsSlice = createSlice({
  name: 'stats',
  initialState: {
    stats: null,
    recentActivity: [],
    loading: false,
    syncing: false,
    lastUpdated: null,
    error: null,
  },
  reducers: {
    bumpAfterActivity(state, action) {
      const { operation, kind = 'document' } = action.payload
      if (!state.stats) {
        state.stats = emptyStats()
      }

      if (kind === 'ai') {
        state.stats.aiRequestsTotal = (state.stats.aiRequestsTotal || 0) + 1
        state.stats.aiRequestsToday = (state.stats.aiRequestsToday || 0) + 1
        state.stats.aiRequestsWeek = (state.stats.aiRequestsWeek || 0) + 1
      } else {
        state.stats.totalDocs = (state.stats.totalDocs || 0) + 1
        state.stats.docsToday = (state.stats.docsToday || 0) + 1
        state.stats.docsThisWeek = (state.stats.docsThisWeek || 0) + 1
      }

      state.stats.timeSavedMinutesWeek = (state.stats.timeSavedMinutesWeek || 0) + 15
      state.stats.storageUsedBytes = (state.stats.storageUsedBytes || 0) + 512000

      const label = OPERATION_LABELS[operation] || (kind === 'ai' ? 'AI chat message' : `${operation} completed`)
      state.recentActivity = [
        {
          id: `live-${Date.now()}`,
          action: label,
          operation: operation || (kind === 'ai' ? 'ai-chat' : 'activity'),
          createdAt: new Date().toISOString(),
        },
        ...state.recentActivity.filter(a => !String(a.id).startsWith('live-')),
      ].slice(0, 10)

      state.lastUpdated = new Date().toISOString()
    },
    clearStats(state) {
      state.stats = null
      state.recentActivity = []
      state.loading = false
      state.syncing = false
      state.lastUpdated = null
      state.error = null
    },
  },
  extraReducers(builder) {
    builder
      .addCase(fetchUserStats.pending, (state, action) => {
        const silent = action.meta.arg?.silent
        if (state.stats && silent) {
          state.syncing = true
        } else {
          state.loading = true
        }
        state.error = null
      })
      .addCase(fetchUserStats.fulfilled, (state, action) => {
        state.loading = false
        state.syncing = false
        state.stats = action.payload.stats
        state.recentActivity = action.payload.recentActivity
        state.lastUpdated = new Date().toISOString()
      })
      .addCase(fetchUserStats.rejected, (state, action) => {
        state.loading = false
        state.syncing = false
        if (action.payload) state.error = action.payload
      })
      .addCase(logout, (state) => {
        state.stats = null
        state.recentActivity = []
        state.loading = false
        state.syncing = false
        state.lastUpdated = null
        state.error = null
      })
  },
})

export const { bumpAfterActivity, clearStats } = statsSlice.actions
export default statsSlice.reducer
