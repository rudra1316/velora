import axios from 'axios'
import { getUserErrorMessage } from '../utils/userError.js'
import { store } from '../redux/store.js'
import { logout } from '../redux/slices/authSlice.js'
import { isDemoSessionActive } from '../utils/demoStorage.js'

const PUBLIC_PATH_PREFIXES = ['/', '/features', '/pricing', '/auth', '/forgot-password']

function isPublicPath(pathname) {
  return PUBLIC_PATH_PREFIXES.some(prefix => (
    pathname === prefix || pathname.startsWith(`${prefix}/`)
  ))
}

const api = axios.create({
  baseURL: '/api',
  timeout: 12000,
  withCredentials: true,
  headers: {
    'X-Requested-With': 'XMLHttpRequest',
  },
})

api.interceptors.response.use(
  res => res,
  err => {
    if (err.response?.status === 401) {
      // Demo users are not authenticated — keep the demo session and stay on the page.
      if (!isDemoSessionActive()) {
        store.dispatch(logout())
        const path = window.location.pathname
        if (!isPublicPath(path)) {
          window.location.href = '/'
        }
      }
    }
    err.userMessage = getUserErrorMessage(err)
    return Promise.reject(err)
  }
)

export default api
