import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { hasAppAccess } from '../../utils/authSession.js'
import { startDemoSession } from '../../redux/slices/authSlice.js'

export default function ProtectedRoute({ children }) {
  const dispatch = useDispatch()
  const { token, user, sessionChecked } = useSelector(s => s.auth)
  const hasAccess = hasAppAccess(token, user)

  useEffect(() => {
    if (!sessionChecked || hasAccess) return
    dispatch(startDemoSession())
  }, [dispatch, sessionChecked, hasAccess])

  if (!sessionChecked || !hasAccess) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent" />
      </div>
    )
  }

  return children
}
