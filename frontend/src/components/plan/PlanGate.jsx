import { Navigate } from 'react-router-dom'
import usePlan from '../../hooks/usePlan.js'
import UpgradePrompt from './UpgradePrompt.jsx'
import { isDemoUser } from '../../utils/authSession.js'
import { useSelector } from 'react-redux'

export default function PlanGate({ children, feature, requiredPlan = 'pro' }) {
  const { isLoggedIn, canUseFeature } = usePlan()
  const user = useSelector(s => s.auth.user)

  if (!isLoggedIn && !isDemoUser(user)) {
    return <Navigate to="/" replace />
  }

  if (feature) {
    const check = canUseFeature(feature)
    if (!check.allowed) {
      return (
        <UpgradePrompt
          feature={feature}
          requiredPlan={check.requiredPlan || requiredPlan}
          message={check.message}
        />
      )
    }
  }

  return children
}
