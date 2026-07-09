import { useEffect, useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  CheckCircle2,
  Star,
  ArrowRight,
  X,
  ShieldCheck,
  Loader2,
  RefreshCw,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import toast from 'react-hot-toast'
import api from '../services/api.js'
import { getUserErrorMessage } from '../utils/userError.js'
import { setCredentials } from '../redux/slices/authSlice.js'
import { BRAND_NAME } from '../config/brand.js'
import {
  loadUserPreferences,
  clearPendingCheckout,
  migratePendingCheckoutFromBrowser,
} from '../services/userDataService.js'
import {
  getPlanPrice,
  getYearlySavingsPercent,
  getMonthlyEquivalent,
} from '../config/planPricing.js'

const proPlanBase = {
  name: 'Pro',
  key: 'pro',
  desc: 'Everything you need for professional document work.',
  popular: true,
  features: (brand) => [
    `Full access to all ${brand} PDF tools`,
    'Unlimited document processing',
    'Work on Web, Mobile and Desktop',
    'Convert scanned PDF to Word with OCR',
    'Sign with digital signatures',
    'No ads',
    'Customer support',
  ],
  cta: 'Pay with UPI',
}

const plans = [
  {
    name: 'Free',
    key: 'free',
    price: 0,
    period: 'forever',
    desc: 'Perfect to get started with essential PDF tools.',
    features: [
      '5 PDF operations/day',
      'PDF Merge & Split',
      'Basic compression',
      'Image to PDF',
      '2GB storage',
      'Community support',
    ],
    cta: 'Get Started Free',
  },
  {
    ...proPlanBase,
    features: proPlanBase.features(BRAND_NAME),
  },
]

const faqs = [
  { q: 'Which payment methods are supported?', a: 'Paid plans use verified UPI checkout through Razorpay. Manual transaction IDs are not accepted.' },
  { q: 'Is there a free plan?', a: 'Yes. The free plan includes 5 PDF operations per day with no payment required.' },
  { q: 'What is the difference between monthly and yearly?', a: 'Monthly billing renews every month. Yearly billing is a one-time payment for 12 months and costs less than paying monthly for a full year.' },
  { q: 'When is my plan activated?', a: 'Only after Razorpay confirms your UPI payment in real time. Entering a random transaction ID will not activate a plan.' },
  { q: 'Can I cancel anytime?', a: 'Yes. Paid plans can be closed from your account settings. Monthly plans renew each month; yearly plans stay active until the end of the 12-month term.' },
]

function formatInr(amount) {
  return new Intl.NumberFormat('en-IN').format(amount)
}

function formatDate(value) {
  if (!value) return '-'
  return new Date(value).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

function hasActivePaidPlan(user) {
  return Boolean(user?.planStatus === 'active'
    && user?.plan !== 'free'
    && (!user?.planExpiresAt || new Date(user.planExpiresAt) > new Date()))
}

function loadRazorpayScript() {
  if (typeof window === 'undefined') return Promise.reject(new Error('Browser only'))
  if (window.Razorpay) return Promise.resolve(window.Razorpay)

  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-razorpay-checkout="true"]')
    if (existing) {
      existing.addEventListener('load', () => resolve(window.Razorpay))
      existing.addEventListener('error', () => reject(new Error('Could not load Razorpay checkout')))
      return
    }

    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.async = true
    script.dataset.razorpayCheckout = 'true'
    script.onload = () => resolve(window.Razorpay)
    script.onerror = () => reject(new Error('Could not load Razorpay checkout'))
    document.body.appendChild(script)
  })
}

function buildOrderRef(plan) {
  const interval = plan.billingInterval || 'monthly'
  return { orderId: `DF-${plan.key.toUpperCase()}-${interval.toUpperCase()}-${Date.now()}` }
}

function getProCheckoutPlan(billingInterval) {
  const price = getPlanPrice('pro', billingInterval)
  return {
    ...plans.find(p => p.key === 'pro'),
    price,
    billingInterval,
    period: billingInterval === 'yearly' ? '/year' : '/month',
  }
}

function billingLabel(interval) {
  return interval === 'yearly' ? 'yearly' : 'monthly'
}

function BillingIntervalToggle({ billingInterval, onChange, yearlySavings }) {
  return (
    <div className="relative mt-8 inline-grid grid-cols-2 rounded-full border border-gray-200 bg-white p-1 shadow-sm">
      <motion.div
        className="pointer-events-none absolute top-1 bottom-1 rounded-full bg-emerald-600 shadow-sm"
        initial={false}
        animate={{
          left: billingInterval === 'monthly' ? '4px' : 'calc(50% + 2px)',
        }}
        style={{ width: 'calc(50% - 6px)' }}
        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
      />
      <button
        type="button"
        onClick={() => onChange('monthly')}
        className={`relative z-10 rounded-full px-5 py-2 text-sm font-semibold transition-colors duration-200 ${
          billingInterval === 'monthly' ? 'text-white' : 'text-gray-600 hover:text-gray-900'
        }`}
      >
        Monthly
      </button>
      <button
        type="button"
        onClick={() => onChange('yearly')}
        className={`relative z-10 flex items-center justify-center gap-2 rounded-full px-5 py-2 text-sm font-semibold transition-colors duration-200 ${
          billingInterval === 'yearly' ? 'text-white' : 'text-gray-600 hover:text-gray-900'
        }`}
      >
        Yearly
        {yearlySavings > 0 && (
          <motion.span
            layout
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
              billingInterval === 'yearly' ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-700'
            }`}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
          >
            Save {yearlySavings}%
          </motion.span>
        )}
      </button>
    </div>
  )
}

function PaymentModal({ plan, onClose }) {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { user, token } = useSelector(state => state.auth)
  const payment = useMemo(() => buildOrderRef(plan), [plan])
  const [submitting, setSubmitting] = useState(false)
  const [paymentStatus, setPaymentStatus] = useState('idle')
  const [checkingPayment, setCheckingPayment] = useState(false)
  const [paymentConfigured, setPaymentConfigured] = useState(true)
  const [razorpayOrderId, setRazorpayOrderId] = useState('')
  const [razorpayKeyId, setRazorpayKeyId] = useState('')
  const [initLoading, setInitLoading] = useState(true)
  const [initError, setInitError] = useState('')
  const [initAttempt, setInitAttempt] = useState(0)
  const isRenewal = hasActivePaidPlan(user) && user?.plan === plan.key

  const applyPaidUser = async (nextUser, message) => {
    dispatch(setCredentials({ user: nextUser }))
    try { await clearPendingCheckout() } catch (_) {}
    localStorage.removeItem('pendingUpiPlan')
    toast.success(message || `${plan.name} activated`)
    onClose()
  }

  const pollPaymentStatus = async (silent = false) => {
    if (!token || !payment.orderId) return null
    if (!silent) setCheckingPayment(true)
    try {
      const res = await api.get(`/payments/upi/status/${encodeURIComponent(payment.orderId)}`)
      const status = res.data.status
      setPaymentStatus(status)
      if (['confirmed', 'renewed'].includes(status) && res.data.user) {
        applyPaidUser(res.data.user, `${plan.name} plan is now active`)
        return res.data
      }
      return res.data
    } catch (_) {
      return null
    } finally {
      if (!silent) setCheckingPayment(false)
    }
  }

  useEffect(() => {
    if (!user || !token) {
      setInitLoading(false)
      return
    }

    let cancelled = false
    const startCheckout = async () => {
      setInitLoading(true)
      setInitError('')
      try {
        const res = await api.post('/payments/upi/init', {
          plan: plan.key,
          amount: plan.price,
          billingInterval: plan.billingInterval || 'monthly',
          orderId: payment.orderId,
        })
        if (cancelled) return
        setPaymentConfigured(res.data.paymentConfigured !== false)
        setRazorpayOrderId(res.data.razorpayOrderId || '')
        setRazorpayKeyId(res.data.razorpayKeyId || '')
        setPaymentStatus(res.data.status || 'pending')
        if (res.data.alreadyPaid && res.data.user) {
          applyPaidUser(res.data.user, `${plan.name} is already active`)
        }
      } catch (err) {
        if (!cancelled) {
          const notConfigured = err.response?.status === 503
            || err.response?.data?.paymentConfigured === false
          if (notConfigured) {
            setPaymentConfigured(false)
          }
          setPaymentStatus('error')
          const message = getUserErrorMessage(err, notConfigured ? 'paymentUnavailable' : 'paymentInit')
          setInitError(message)
          toast.error(message)
        }
      } finally {
        if (!cancelled) setInitLoading(false)
      }
    }

    startCheckout()
    return () => { cancelled = true }
  }, [user, token, plan.key, plan.price, plan.billingInterval, payment.orderId, initAttempt])

  useEffect(() => {
    if (!user || !token || submitting) return
    if (!paymentConfigured || !razorpayOrderId) return
    if (!['pending', 'checking'].includes(paymentStatus) && paymentStatus !== 'idle') return

    const interval = setInterval(() => {
      pollPaymentStatus(true)
    }, 2500)

    return () => clearInterval(interval)
  }, [user, token, paymentStatus, submitting, payment.orderId, paymentConfigured, razorpayOrderId])

  const verifyGatewayPayment = async (response) => {
    setSubmitting(true)
    setPaymentStatus('checking')
    try {
      const res = await api.post('/payments/upi/verify', {
        orderId: payment.orderId,
        razorpayPaymentId: response.razorpay_payment_id,
        razorpaySignature: response.razorpay_signature,
      })
      applyPaidUser(res.data.user, res.data.message || `${plan.name} activated`)
    } catch (err) {
      setPaymentStatus('pending')
      toast.error(getUserErrorMessage(err, 'paymentVerify'))
      await pollPaymentStatus(true)
    } finally {
      setSubmitting(false)
    }
  }

  const handlePayNow = async () => {
    if (!user || !token) {
      const pending = {
        plan: plan.key,
        amount: plan.price,
        billingInterval: plan.billingInterval || 'monthly',
        orderId: payment.orderId,
        createdAt: new Date().toISOString(),
      }
      localStorage.setItem('pendingUpiPlan', JSON.stringify(pending))
      toast.error('Please login before paying')
      navigate('/auth')
      return
    }

    if (!paymentConfigured || !razorpayKeyId || !razorpayOrderId) {
      toast.error('Online payments are temporarily unavailable. Please try again later.')
      return
    }

    setSubmitting(true)
    try {
      const Razorpay = await loadRazorpayScript()
      const checkout = new Razorpay({
        key: razorpayKeyId,
        amount: plan.price * 100,
        currency: 'INR',
        name: BRAND_NAME,
        description: `${plan.name} ${billingLabel(plan.billingInterval)} plan`,
        order_id: razorpayOrderId,
        prefill: {
          name: user?.name || '',
          email: user?.email || '',
        },
        notes: {
          orderRef: payment.orderId,
          plan: plan.key,
        },
        theme: { color: '#16a34a' },
        method: { upi: true, card: false, netbanking: false, wallet: false },
        handler: verifyGatewayPayment,
        modal: {
          ondismiss: () => {
            setSubmitting(false)
            pollPaymentStatus(true)
          },
        },
      })

      checkout.on('payment.failed', (event) => {
        setSubmitting(false)
        setPaymentStatus('pending')
        toast.error(event.error?.description || 'Your payment could not be completed. Please try again.')
      })

      checkout.open()
      setSubmitting(false)
    } catch (err) {
      setSubmitting(false)
      toast.error(getUserErrorMessage(err, 'paymentCheckout'))
    }
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="modal-shell bg-gray-950/50 backdrop-blur-sm"
      onClick={onClose}>
      <motion.div initial={{ scale: 0.96, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, y: 20 }}
        className="modal-panel sm:max-w-2xl"
        onClick={e => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 border-b border-gray-100 p-4 sm:p-6 shrink-0">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-emerald-600">Secure UPI checkout</p>
            <h2 className="mt-1 text-xl sm:text-2xl font-bold text-gray-900">{isRenewal ? 'Renew' : 'Activate'} {plan.name} Plan</h2>
            <p className="mt-1 text-xs sm:text-sm text-gray-500">
              Pay INR {formatInr(plan.price)} for the {billingLabel(plan.billingInterval)} plan with UPI. Your plan activates only after Razorpay confirms the payment.
              {isRenewal ? ` Your current close date is ${formatDate(user?.planExpiresAt)}.` : ''}
            </p>
          </div>
          <button onClick={onClose} className="rounded-full p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700">
            <X size={20} strokeWidth={3} />
          </button>
        </div>

        <div className="grid gap-4 sm:gap-6 p-4 sm:p-6 md:grid-cols-[220px_1fr] overflow-y-auto flex-1">
          <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4 text-center mx-auto w-full max-w-[240px] md:max-w-none md:mx-0">
            <div className="mx-auto flex h-[180px] w-[180px] sm:h-[220px] sm:w-[220px] items-center justify-center rounded-xl bg-white p-6 shadow-sm">
              <ShieldCheck className="text-emerald-600" size={72} />
            </div>
            <p className="mt-4 text-sm font-semibold text-emerald-900">Verified UPI payment</p>
            <p className="mt-1 text-xs text-emerald-800/80">
              Fake or random transaction IDs cannot activate a plan anymore.
            </p>
          </div>

          <div className="space-y-4">
            {initLoading && (
              <div className="rounded-xl border border-emerald-100 bg-white p-6 text-center">
                <Loader2 size={28} className="mx-auto animate-spin text-emerald-600" />
                <p className="mt-3 text-sm font-semibold text-gray-700">Preparing secure checkout...</p>
              </div>
            )}

            {!initLoading && initError && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                <p className="font-semibold">Unable to start checkout</p>
                <p className="mt-1 text-xs leading-relaxed">{initError}</p>
                <button
                  type="button"
                  onClick={() => setInitAttempt(n => n + 1)}
                  className="mt-3 inline-flex items-center gap-2 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
                >
                  <RefreshCw size={14} />
                  Try again
                </button>
              </div>
            )}

            {!paymentConfigured && !initLoading && !initError && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                Online payments are temporarily unavailable. Please try again later or contact our support team.
              </div>
            )}

            <div className="rounded-xl border border-gray-100 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">Amount</p>
              <p className="mt-1 text-3xl font-bold text-gray-900">INR {formatInr(plan.price)}</p>
              <p className="mt-1 text-xs text-gray-500">
                {plan.billingInterval === 'yearly' ? 'Billed once per year' : 'Billed every month'}
              </p>
              <p className="mt-1 text-xs text-gray-500">Order reference: {payment.orderId}</p>
            </div>

            <div className="rounded-xl border border-gray-100 bg-gray-50 px-4 py-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-gray-700">
                  {(checkingPayment || paymentStatus === 'checking') ? (
                    <Loader2 size={16} className="animate-spin text-emerald-600" />
                  ) : paymentStatus === 'confirmed' || paymentStatus === 'renewed' ? (
                    <CheckCircle2 size={16} className="text-emerald-600" />
                  ) : (
                    <RefreshCw size={16} className="text-gray-400" />
                  )}
                  <span className="font-medium">
                    {paymentStatus === 'checking' || submitting
                      ? 'Verifying your payment...'
                      : paymentStatus === 'confirmed' || paymentStatus === 'renewed'
                        ? 'Payment confirmed'
                        : paymentStatus === 'pending'
                          ? 'Waiting for verified UPI payment'
                          : paymentStatus === 'error'
                            ? 'Checkout unavailable'
                            : 'Real-time payment check active'}
                  </span>
                </div>
                <button type="button" onClick={() => pollPaymentStatus(false)} disabled={checkingPayment || submitting || !paymentConfigured}
                  className="text-xs font-semibold text-emerald-700 hover:underline disabled:opacity-50">
                  Check now
                </button>
              </div>
              <p className="mt-1 text-xs text-gray-500">
                Use the secure checkout button below. We verify payment with Razorpay automatically every few seconds.
              </p>
            </div>

            <button onClick={handlePayNow} disabled={submitting || checkingPayment || initLoading || !paymentConfigured || !razorpayOrderId}
              className="btn-primary w-full justify-center rounded-xl py-3 disabled:opacity-60">
              <ShieldCheck size={16} />
              {submitting ? 'Opening secure checkout...' : `Pay INR ${formatInr(plan.price)} with UPI`}
            </button>

            {!user && (
              <p className="text-xs leading-relaxed text-gray-500">
                Login is required to attach the payment to your account. Your selected plan is saved before redirecting.
              </p>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}

export default function PricingPage() {
  const [billingInterval, setBillingInterval] = useState('monthly')
  const [selectedPlan, setSelectedPlan] = useState(null)
  const dispatch = useDispatch()
  const { user, token } = useSelector(state => state.auth)
  const yearlySavings = getYearlySavingsPercent('pro')
  const proYearlyPrice = getPlanPrice('pro', 'yearly')
  const proYearlyMonthlyEquiv = getMonthlyEquivalent('pro')

  useEffect(() => {
    if (!token) return

    let mounted = true
    api.get('/auth/me')
      .then(res => {
        if (mounted) dispatch(setCredentials({ user: res.data.user }))
      })
      .catch(() => {})

    return () => { mounted = false }
  }, [dispatch, token])

  useEffect(() => {
    if (!user || !token) return

    let mounted = true
    const restorePendingCheckout = async () => {
      try {
        const prefs = await loadUserPreferences()
        let pending = prefs.pendingUpiPlan

        const migrated = await migratePendingCheckoutFromBrowser().catch(() => null)
        if (migrated) pending = migrated

        if (!mounted || !pending?.plan) return
        const planMatch = pending.plan === 'pro'
          ? getProCheckoutPlan(pending.billingInterval || 'monthly')
          : plans.find(p => p.key === pending.plan)
        if (!planMatch) {
          await clearPendingCheckout()
          return
        }
        if (pending.billingInterval) {
          setBillingInterval(pending.billingInterval)
        }
        setSelectedPlan(planMatch)
        toast.success('Continue your pending payment checkout')
      } catch (_) {}
    }

    restorePendingCheckout()
    return () => { mounted = false }
  }, [user, token])

  return (
    <div className="min-h-screen gradient-bg-hero mesh-bg pt-8 sm:pt-12 pb-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
          className="text-center mb-10 sm:mb-14">
          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-gray-900 mb-4">
            Start Free. <span className="gradient-text">Upgrade With UPI.</span>
          </h1>
          <p className="text-gray-500 text-base sm:text-lg max-w-xl mx-auto px-2">
            No card payment. Choose monthly or yearly billing and complete verified UPI checkout through Razorpay.
          </p>

          <BillingIntervalToggle
            billingInterval={billingInterval}
            onChange={setBillingInterval}
            yearlySavings={yearlySavings}
          />
        </motion.div>

        <div className="grid md:grid-cols-2 gap-6 mb-16 max-w-4xl mx-auto">
          {plans.map((plan, i) => {
            const activePaid = hasActivePaidPlan(user)
            const isCurrentActivePlan = activePaid && user?.plan === plan.key
            const paidLockedByCurrentPlan = activePaid && plan.key !== 'free' && !isCurrentActivePlan
            const isPro = plan.key === 'pro'
            const displayPrice = isPro ? getPlanPrice('pro', billingInterval) : plan.price
            const displayPeriod = isPro
              ? (billingInterval === 'yearly' ? '/year' : '/month')
              : plan.period
            const checkoutPlan = isPro ? getProCheckoutPlan(billingInterval) : plan

            return (
            <motion.div key={plan.name} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              className={`relative card p-8 ${plan.popular ? 'border-emerald-400 shadow-glow-sm ring-1 ring-emerald-200' : ''}`}>
              {plan.popular && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <span className="flex items-center gap-1 px-4 py-1 rounded-full text-xs font-bold text-white"
                    style={{ background: 'linear-gradient(135deg, #22c55e, #16a34a)' }}>
                    <Star size={10} className="fill-white" /> Most Popular
                  </span>
                </div>
              )}

              <h2 className="font-bold text-lg text-gray-900 mb-1">{plan.name}</h2>
              <p className="text-xs text-gray-400 mb-5">{plan.desc}</p>

              <div className="mb-2 min-h-[3rem]">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={isPro ? `${billingInterval}-${displayPrice}` : 'free-price'}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.22, ease: 'easeOut' }}
                    className="flex items-end gap-1"
                  >
                    <span className="font-display text-4xl font-bold text-gray-900">
                      {displayPrice === 0 ? 'INR 0' : `INR ${formatInr(displayPrice)}`}
                    </span>
                    <span className="text-gray-400 text-sm mb-1">{displayPeriod}</span>
                  </motion.div>
                </AnimatePresence>
              </div>

              <div className="mb-4 min-h-[1.25rem]">
                <AnimatePresence mode="wait">
                  {isPro && billingInterval === 'yearly' && (
                    <motion.p
                      key="yearly-hint"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2 }}
                      className="text-xs text-emerald-700"
                    >
                      Equivalent to INR {formatInr(proYearlyMonthlyEquiv)}/month — save {yearlySavings}% vs monthly
                    </motion.p>
                  )}
                  {isPro && billingInterval === 'monthly' && (
                    <motion.p
                      key="monthly-hint"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2 }}
                      className="text-xs text-gray-500"
                    >
                      Or pay INR {formatInr(proYearlyPrice)}/year and save {yearlySavings}%
                    </motion.p>
                  )}
                </AnimatePresence>
              </div>

              {isCurrentActivePlan && (
                <div className="mb-4 rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-sm text-emerald-800">
                  <p className="font-semibold">Already active</p>
                  <p className="mt-1 text-xs">Close date: {formatDate(user?.planExpiresAt)}</p>
                </div>
              )}

              {plan.key === 'free' ? (
                <Link to="/auth"
                  className={`btn-secondary mb-6 w-full justify-center rounded-xl py-3 text-sm ${activePaid ? 'pointer-events-none opacity-60' : ''}`}>
                  {activePaid ? 'Paid plan active' : plan.cta} {!activePaid && <ArrowRight size={14} />}
                </Link>
              ) : isCurrentActivePlan ? (
                <button onClick={() => setSelectedPlan(getProCheckoutPlan(billingInterval))}
                  className="btn-primary mb-6 w-full justify-center rounded-xl py-3 text-sm">
                  Renew Plan <ArrowRight size={14} />
                </button>
              ) : paidLockedByCurrentPlan ? (
                <button disabled
                  className="mb-6 flex w-full items-center justify-center gap-2 rounded-xl border border-gray-200 bg-gray-100 py-3 text-sm font-semibold text-gray-400">
                  Plan already active
                </button>
              ) : (
                <button onClick={() => setSelectedPlan(checkoutPlan)}
                  className={`w-full flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm mb-6 transition-all ${plan.popular ? 'btn-primary' : 'btn-secondary'
                    }`}>
                  {plan.cta} <ArrowRight size={14} />
                </button>
              )}

              <ul className="space-y-2.5">
                {plan.features.map(f => (
                  <li key={f} className="flex items-center gap-2.5 text-sm text-gray-600">
                    <CheckCircle2 size={15} className="text-emerald-500 shrink-0" />
                    {f}
                  </li>
                ))}
              </ul>
            </motion.div>
            )
          })}
        </div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}
          className="max-w-2xl mx-auto">
          <h2 className="font-display text-3xl font-bold text-center text-gray-900 mb-8">Frequently Asked <span className="gradient-text">Questions</span></h2>
          <div className="space-y-4">
            {faqs.map(f => (
              <div key={f.q} className="card p-6">
                <p className="font-semibold text-gray-900 mb-2 text-sm">{f.q}</p>
                <p className="text-sm text-gray-500 leading-relaxed">{f.a}</p>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      <AnimatePresence>
        {selectedPlan && <PaymentModal plan={selectedPlan} onClose={() => setSelectedPlan(null)} />}
      </AnimatePresence>
    </div>
  )
}
