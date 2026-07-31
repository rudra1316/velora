import api from './api.js'
import { logout, setCredentials, setSessionChecked, startDemoSession } from '../redux/slices/authSlice.js'
import { COOKIE_SESSION, DEMO_USER, isDemoUser } from '../utils/authSession.js'
import { isDemoSessionActive, isDemoAutoStartSuppressed, migrateDemoSessionStorage, clearDemoStorage } from '../utils/demoStorage.js'

export async function restoreSession(dispatch) {
  migrateDemoSessionStorage()

  if (isDemoSessionActive()) {
    if (isDemoAutoStartSuppressed()) {
      clearDemoStorage()
    } else {
      dispatch(startDemoSession())
      dispatch(setSessionChecked(true))
      return DEMO_USER
    }
  }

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

export async function logoutSession(dispatch, user) {
  const isDemo = isDemoUser(user) || isDemoSessionActive()
  if (!isDemo) {
    try {
      await api.post('/auth/logout')
    } catch (_) {
      // Clear client state even if the request fails
    }
  }
  dispatch(logout())
}
