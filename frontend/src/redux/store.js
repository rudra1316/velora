import { configureStore } from '@reduxjs/toolkit'
import authSlice from './slices/authSlice.js'
import uiSlice from './slices/uiSlice.js'
import pdfSlice from './slices/pdfSlice.js'
import aiSlice from './slices/aiSlice.js'
import statsSlice from './slices/statsSlice.js'

export const store = configureStore({
  reducer: {
    auth: authSlice,
    ui: uiSlice,
    pdf: pdfSlice,
    ai: aiSlice,
    stats: statsSlice,
  },
})
