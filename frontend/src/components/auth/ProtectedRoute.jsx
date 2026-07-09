import { Navigate, useLocation } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { isLoggedInSession } from '../../utils/authSession.js'

export default function ProtectedRoute({ children }) {
  const { token, user, sessionChecked } = useSelector(s => s.auth)
  const location = useLocation()

  if (!sessionChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent" />
      </div>
    )
  }

  if (!isLoggedInSession(token, user)) {
    return <Navigate to="/auth" replace state={{ from: location.pathname }} />
  }

  return children
}
