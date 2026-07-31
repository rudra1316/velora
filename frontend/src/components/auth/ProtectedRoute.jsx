import { useEffect } from 'react'
import { Navigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { hasAppAccess } from '../../utils/authSession.js'
import { startDemoSession } from '../../redux/slices/authSlice.js'
import { isDemoAutoStartSuppressed } from '../../utils/demoStorage.js'

export default function ProtectedRoute({ children }) {
  const dispatch = useDispatch()
  const { token, user, sessionChecked } = useSelector(s => s.auth)
  const hasAccess = hasAppAccess(token, user)
  const demoSuppressed = isDemoAutoStartSuppressed()

  useEffect(() => {
    if (!sessionChecked || hasAccess || demoSuppressed) return
    dispatch(startDemoSession())
  }, [dispatch, sessionChecked, hasAccess, demoSuppressed])

  if (!sessionChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent" />
      </div>
    )
  }

  if (!hasAccess) {
    if (demoSuppressed) {
      return <Navigate to="/" replace />
    }
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent" />
      </div>
    )
  }

  return children
}
