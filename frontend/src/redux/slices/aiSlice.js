import { createSlice } from '@reduxjs/toolkit'
import { logout, setCredentials } from './authSlice.js'

const WELCOME = {
  role: 'bot',
  text: 'Hi! I\'m your personal Velora AI assistant. How can I help you with your documents today?',
  time: new Date().toISOString(),
}

const aiSlice = createSlice({
  name: 'ai',
  initialState: {
    messages: [WELCOME],
    loading: false,
    userId: null,
    apiKey: '',
  },
  reducers: {
    addMessage(state, action) {
      state.messages.push(action.payload)
    },
    setMessages(state, action) {
      state.messages = action.payload?.length ? action.payload : [WELCOME]
    },
    setLoading(state, action) {
      state.loading = action.payload
    },
    clearChat(state) {
      state.messages = [{ ...WELCOME, time: new Date().toISOString() }]
    },
    setUserChat(state, action) {
      state.userId = action.payload.userId
      state.messages = action.payload.messages?.length
        ? action.payload.messages
        : [{ ...WELCOME, time: new Date().toISOString() }]
    },
    setApiKey(state, action) {
      state.apiKey = action.payload
    },
  },
  extraReducers(builder) {
    builder.addCase(logout, (state) => {
      state.messages = [{ ...WELCOME, time: new Date().toISOString() }]
      state.userId = null
      state.loading = false
    })
    builder.addCase(setCredentials, (state, action) => {
      const newUserId = action.payload.user?.id
      if (state.userId && newUserId && state.userId !== newUserId) {
        state.messages = [{ ...WELCOME, time: new Date().toISOString() }]
        state.userId = null
      }
    })
  },
})

export const { addMessage, setMessages, setLoading, clearChat, setUserChat, setApiKey } = aiSlice.actions
export default aiSlice.reducer
