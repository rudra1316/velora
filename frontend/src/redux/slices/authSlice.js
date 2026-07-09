import { createSlice } from '@reduxjs/toolkit'
import { COOKIE_SESSION, resolveSessionToken } from '../../utils/authSession.js'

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
}

const legacyToken = localStorage.getItem('token')
if (legacyToken) {
  localStorage.removeItem('token')
  localStorage.removeItem('user')
}

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    user: null,
    token: null,
    sessionChecked: false,
    loading: false,
    error: null,
  },
  reducers: {
    setCredentials(state, action) {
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
    },
    setSessionChecked(state, action) {
      state.sessionChecked = action.payload ?? true
    },
    setLoading(state, action) { state.loading = action.payload },
    setError(state, action) { state.error = action.payload },
  },
})

export const { setCredentials, logout, setSessionChecked, setLoading, setError } = authSlice.actions
export default authSlice.reducer
