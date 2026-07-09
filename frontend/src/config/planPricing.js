export const BILLING_INTERVALS = ['monthly', 'yearly']

export const PLAN_PRICING = {
  pro: {
    monthly: 199,
    yearly: 1499,
  },
}

export function getPlanPrice(planKey, billingInterval = 'monthly') {
  const interval = BILLING_INTERVALS.includes(billingInterval) ? billingInterval : 'monthly'
  return PLAN_PRICING[planKey]?.[interval] ?? 0
}

export function getYearlySavingsPercent(planKey = 'pro') {
  const monthly = PLAN_PRICING[planKey]?.monthly || 0
  const yearly = PLAN_PRICING[planKey]?.yearly || 0
  if (!monthly || !yearly) return 0
  const fullYearMonthly = monthly * 12
  return Math.round(((fullYearMonthly - yearly) / fullYearMonthly) * 100)
}

export function getMonthlyEquivalent(planKey = 'pro') {
  const yearly = PLAN_PRICING[planKey]?.yearly || 0
  return Math.round(yearly / 12)
}
