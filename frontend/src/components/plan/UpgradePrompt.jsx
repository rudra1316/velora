import { Link } from 'react-router-dom'
import { Crown, Users, LogIn } from 'lucide-react'

export default function UpgradePrompt({
  title = 'Upgrade required',
  message = 'This feature is available on a paid plan.',
  requiredPlan = 'pro',
  code,
  compact = false,
}) {
  const isTeam = requiredPlan === 'team'
  const isLogin = code === 'LOGIN_REQUIRED'

  if (compact) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <p>{message}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {isLogin ? (
            <Link to="/auth" className="btn-primary text-xs py-1.5 px-3">Sign in</Link>
          ) : (
            <Link to="/pricing" className="btn-primary text-xs py-1.5 px-3">
              {isTeam ? 'Upgrade to Team' : 'Upgrade to Pro'}
            </Link>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="card p-6 sm:p-8 text-center max-w-lg mx-auto">
      <div className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl ${
        isTeam ? 'bg-violet-100 text-violet-600' : 'bg-amber-100 text-amber-600'
      }`}>
        {isLogin ? <LogIn size={24} /> : isTeam ? <Users size={24} /> : <Crown size={24} />}
      </div>
      <h2 className="text-xl font-bold text-gray-900">{title}</h2>
      <p className="mt-2 text-sm text-gray-600 leading-relaxed">{message}</p>
      <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
        {isLogin ? (
          <Link to="/auth" className="btn-primary justify-center">Sign in to continue</Link>
        ) : (
          <Link to="/pricing" className="btn-primary justify-center">
            {isTeam ? 'View Team plan' : 'View Pro plan'}
          </Link>
        )}
        <Link to="/pricing" className="btn-secondary justify-center">Compare plans</Link>
      </div>
    </div>
  )
}
