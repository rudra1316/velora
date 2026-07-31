import { createSlice } from '@reduxjs/toolkit'
import { COOKIE_SESSION, DEMO_TOKEN, DEMO_USER, isDemoUser, resolveSessionToken } from '../../utils/authSession.js'
import {
  activateDemoSession,
  clearDemoAutoStartSuppression,
  clearDemoStorage,
  isDemoAutoStartSuppressed,
  isDemoSessionActive,
  suppressDemoAutoStart,
} from '../../utils/demoStorage.js'

const USER_STORAGE_KEY = 'velora_user'

function parseStoredUser() {
  try {
    const value = sessionStorage.getItem(USER_STORAGE_KEY)
    if (!value) return null
    return JSON.parse(value)
  } catch (_) {
    sessionStorage.removeItem(USER_STORAGE_KEY)
    return null
  }
}

function userForStorage(user) {
  if (!user) return {}
  const { profilePicture, ...rest } = user
  if (!profilePicture || profilePicture.startsWith('data:image/')) {
    return rest
  }
  return { ...rest, profilePicture }
}

function persistUser(user) {
  if (isDemoUser(user)) return
  try {
    sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(userForStorage(user)))
  } catch (_) {
    sessionStorage.removeItem(USER_STORAGE_KEY)
  }
}

function clearStoredAuth() {
  localStorage.removeItem('token')
  localStorage.removeItem('user')
  sessionStorage.removeItem(USER_STORAGE_KEY)
  clearDemoStorage()
}

const legacyToken = localStorage.getItem('token')
if (legacyToken) {
  localStorage.removeItem('token')
  localStorage.removeItem('user')
}

function getInitialAuthState() {
  if (isDemoSessionActive() && !isDemoAutoStartSuppressed()) {
    return {
      user: DEMO_USER,
      token: DEMO_TOKEN,
      sessionChecked: false,
      loading: false,
      error: null,
    }
  }
  return {
    user: null,
    token: null,
    sessionChecked: false,
    loading: false,
    error: null,
  }
}

const authSlice = createSlice({
  name: 'auth',
  initialState: getInitialAuthState(),
  reducers: {
    startDemoSession(state) {
      clearDemoAutoStartSuppression()
      state.user = DEMO_USER
      state.token = DEMO_TOKEN
      state.sessionChecked = true
      state.error = null
      activateDemoSession()
    },
    setCredentials(state, action) {
      clearDemoAutoStartSuppression()
      if (!isDemoUser(action.payload.user)) {
        clearDemoStorage()
      }
      state.user = action.payload.user
      state.token = resolveSessionToken(action.payload.token)
      state.sessionChecked = true
      persistUser(action.payload.user)
      localStorage.removeItem('token')
      localStorage.removeItem('user')
    },
    logout(state) {
      state.user = null
      state.token = null
      state.sessionChecked = true
      clearStoredAuth()
      suppressDemoAutoStart()
    },
    setSessionChecked(state, action) {
      state.sessionChecked = action.payload ?? true
    },
    setLoading(state, action) { state.loading = action.payload },
    setError(state, action) { state.error = action.payload },
  },
})

export const { setCredentials, logout, setSessionChecked, setLoading, setError, startDemoSession } = authSlice.actions
export default authSlice.reducer
