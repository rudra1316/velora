import api from './api.js'
import { logout, setCredentials, setSessionChecked } from '../redux/slices/authSlice.js'
import { COOKIE_SESSION } from '../utils/authSession.js'

export async function restoreSession(dispatch) {
  try {
    const { data } = await api.get('/auth/me', { timeout: 5000 })
    dispatch(setCredentials({ user: data.user, token: COOKIE_SESSION }))
    return data.user
  } catch (_) {
    dispatch(logout())
    return null
  } finally {
    dispatch(setSessionChecked(true))
  }
}

export async function logoutSession(dispatch) {
  try {
    await api.post('/auth/logout')
  } catch (_) {
    // Clear client state even if the request fails
  }
  dispatch(logout())
}
