import { Navigate } from 'react-router-dom'
import usePlan from '../../hooks/usePlan.js'
import UpgradePrompt from './UpgradePrompt.jsx'

export default function PlanGate({ children, feature, requiredPlan = 'pro' }) {
  const { isLoggedIn, canUseFeature } = usePlan()

  if (!isLoggedIn) {
    return <Navigate to="/auth" replace />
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
