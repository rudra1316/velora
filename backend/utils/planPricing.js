export const BILLING_INTERVALS = ['monthly', 'yearly']

export const PLAN_PRICING = {
  pro: {
    monthly: 199,
    yearly: 1499,
  },
}

export function getPlanPrice(plan, billingInterval = 'monthly') {
  const normalizedPlan = String(plan || '').toLowerCase()
  const interval = BILLING_INTERVALS.includes(billingInterval) ? billingInterval : 'monthly'
  return PLAN_PRICING[normalizedPlan]?.[interval] ?? null
}

export function getPlanDurationMonths(billingInterval = 'monthly') {
  return billingInterval === 'yearly' ? 12 : 1
}

export function validatePlanPayment(plan, amount, billingInterval = 'monthly') {
  const expected = getPlanPrice(plan, billingInterval)
  if (expected == null) {
    return { valid: false, message: 'Invalid paid plan selected' }
  }
  if (Number(amount) !== expected) {
    return { valid: false, message: 'Payment amount does not match the selected plan' }
  }
  return { valid: true, price: expected, billingInterval }
}
