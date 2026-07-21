import { useMemo } from 'react'
import { useSelector } from 'react-redux'
import { getPlanFeatures } from '../utils/planFeatures.js'
import { isDemoUser } from '../utils/authSession.js'

export default function usePlan() {
  const { user, token } = useSelector(s => s.auth)
  const { stats } = useSelector(s => s.stats)

  const isLoggedIn = Boolean(token && user?.id && !isDemoUser(user))
  const isDemo = isDemoUser(user)
  const features = getPlanFeatures()

  return useMemo(() => ({
    user,
    isLoggedIn,
    isDemo,
    effectivePlan: 'free',
    features,
    isPaid: true,
    docsToday: stats?.docsToday ?? 0,
    storageUsedBytes: stats?.storageUsedBytes ?? 0,
    storageLimitBytes: stats?.storageLimitBytes ?? features.storageLimitBytes,
    dailyOps: { allowed: true, remaining: null },
    canUsePdfTool: () => ({ allowed: true }),
    canUseConverter: () => ({ allowed: true }),
    canUseFeature: () => ({ allowed: true, features }),
  }), [user, isLoggedIn, isDemo, stats, features])
}
