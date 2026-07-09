import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import api from '../../services/api.js'
import { migratePendingCheckoutFromBrowser } from '../../services/userDataService.js'
import { fetchUserStats, bumpAfterActivity } from '../../redux/slices/statsSlice.js'
import { STATS_BUMP_EVENT, STATS_REFRESH_EVENT } from '../../services/statsSync.js'
import { setCredentials } from '../../redux/slices/authSlice.js'
import { isLoggedInSession } from '../../utils/authSession.js'
import { COOKIE_SESSION } from '../../utils/authSession.js'

export default function UserStatsSync() {
  const dispatch = useDispatch()
  const { token, user, sessionChecked } = useSelector(s => s.auth)

  const isLoggedIn = sessionChecked && isLoggedInSession(token, user)

  useEffect(() => {
    const onRefresh = (event) => {
      dispatch(fetchUserStats(event.detail || { silent: true }))
    }
    const onBump = (event) => {
      if (event.detail) dispatch(bumpAfterActivity(event.detail))
    }

    window.addEventListener(STATS_REFRESH_EVENT, onRefresh)
    window.addEventListener(STATS_BUMP_EVENT, onBump)

    return () => {
      window.removeEventListener(STATS_REFRESH_EVENT, onRefresh)
      window.removeEventListener(STATS_BUMP_EVENT, onBump)
    }
  }, [dispatch])

  useEffect(() => {
    if (!isLoggedIn) return undefined

    let mounted = true
    Promise.all([
      api.get('/auth/me'),
      migratePendingCheckoutFromBrowser().catch(() => null),
    ])
      .then(([meRes]) => {
        if (mounted) dispatch(setCredentials({ token: COOKIE_SESSION, user: meRes.data.user }))
      })
      .catch(() => {})

    dispatch(fetchUserStats({ silent: false }))

    const interval = setInterval(() => {
      dispatch(fetchUserStats({ silent: true }))
    }, 4000)

    const onFocus = () => dispatch(fetchUserStats({ silent: true }))
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        dispatch(fetchUserStats({ silent: true }))
      }
    }

    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      mounted = false
      clearInterval(interval)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [dispatch, isLoggedIn, user?.id])

  return null
}
