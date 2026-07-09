import { v4 as uuid } from 'uuid'
import db from '../db/database.js'
import { sanitizeUserMessage } from '../utils/userMessage.js'
import {
  createOrder,
  fetchPayment,
  findCapturedPaymentForOrder,
  getPublicKeyId,
  isPaymentCaptured,
  isRazorpayConfigured,
  verifyPaymentSignature,
} from '../services/razorpayService.js'
import {
  getPlanDurationMonths,
  validatePlanPayment,
} from '../utils/planPricing.js'

const REFUND_WINDOW_DAYS = 7

function daysSince(isoDate) {
  const ms = Date.now() - new Date(isoDate).getTime()
  return ms / (1000 * 60 * 60 * 24)
}

function isPaidPlanActive(user) {
  return user?.planStatus === 'active'
    && user?.plan !== 'free'
    && (!user?.planExpiresAt || new Date(user.planExpiresAt) > new Date())
}

function buildCancellationInfo(user, latestPayment) {
  if (!isPaidPlanActive(user)) {
    return {
      canCancel: false,
      refundEligible: false,
      refundAmount: 0,
      refundCurrency: 'INR',
      daysSincePurchase: null,
      refundDeadlineDays: REFUND_WINDOW_DAYS,
      message: 'No active paid plan to close.',
    }
  }

  if (!latestPayment) {
    return {
      canCancel: true,
      refundEligible: false,
      refundAmount: 0,
      refundCurrency: 'INR',
      daysSincePurchase: null,
      refundDeadlineDays: REFUND_WINDOW_DAYS,
      plan: user.plan,
      purchasedAt: user.planStartedAt,
      message: 'Plan can be closed. No payment record found for refund.',
    }
  }

  const elapsed = daysSince(latestPayment.createdAt)
  const refundEligible = elapsed <= REFUND_WINDOW_DAYS
  const remainingDays = Math.max(0, Math.ceil(REFUND_WINDOW_DAYS - elapsed))

  return {
    canCancel: true,
    refundEligible,
    refundAmount: refundEligible ? latestPayment.amount : 0,
    refundCurrency: latestPayment.currency || 'INR',
    daysSincePurchase: Math.floor(elapsed),
    refundDaysRemaining: refundEligible ? remainingDays : 0,
    refundDeadlineDays: REFUND_WINDOW_DAYS,
    plan: user.plan,
    purchasedAt: latestPayment.createdAt,
    paymentId: latestPayment.id,
    message: refundEligible
      ? `You are within the ${REFUND_WINDOW_DAYS}-day refund window. Payment will be returned to your DocFlow account.`
      : `Your plan was purchased more than ${REFUND_WINDOW_DAYS} days ago. The plan will close without a refund.`,
  }
}

async function finalizeVerifiedPayment(user, pendingPayment, gatewayPayment) {
  const normalizedPlan = pendingPayment.plan
  const billingInterval = pendingPayment.billingInterval || 'monthly'
  const durationMonths = getPlanDurationMonths(billingInterval)
  const now = new Date()
  const nowIso = now.toISOString()
  const activeUntil = user.planExpiresAt ? new Date(user.planExpiresAt) : null
  const renewCurrentPlan = user.isPlanActive && user.plan === normalizedPlan && activeUntil && activeUntil > now
  const startsAt = renewCurrentPlan ? activeUntil : now
  const expiresAt = new Date(startsAt)
  expiresAt.setMonth(expiresAt.getMonth() + durationMonths)
  const paymentStatus = renewCurrentPlan ? 'renewed' : 'confirmed'
  const transactionRef = gatewayPayment.id

  const duplicate = await db.payments.findByTransactionRef(transactionRef)
  if (duplicate && duplicate.id !== pendingPayment.id) {
    const error = new Error('This payment was already used for another order')
    error.statusCode = 409
    throw error
  }

  const savedPayment = await db.payments.confirmPending(pendingPayment.orderRef, pendingPayment.userId, {
    transactionRef,
    gatewayPaymentId: gatewayPayment.id,
    status: paymentStatus,
    confirmedAt: nowIso,
  })

  if (!savedPayment) {
    const error = new Error('Payment session could not be confirmed')
    error.statusCode = 400
    throw error
  }

  const updatedUser = await db.users.activatePlan(
    pendingPayment.userId,
    normalizedPlan,
    renewCurrentPlan ? (user.planStartedAt || nowIso) : nowIso,
    expiresAt.toISOString(),
    nowIso,
    billingInterval
  )

  return {
    savedPayment,
    updatedUser,
    paymentStatus,
    renewCurrentPlan,
    normalizedPlan,
  }
}

async function syncPendingPaymentFromGateway(pendingPayment, user) {
  if (!pendingPayment || pendingPayment.status !== 'pending' || !pendingPayment.gatewayOrderId) {
    return null
  }

  const gatewayPayment = await findCapturedPaymentForOrder(
    pendingPayment.gatewayOrderId,
    pendingPayment.amount
  )
  if (!gatewayPayment) return null

  return finalizeVerifiedPayment(user, pendingPayment, gatewayPayment)
}

export async function getPlanCancellationInfo(req, res) {
  try {
    const user = await db.users.findById(req.userId)
    if (!user) return res.status(404).json({ message: 'User not found' })

    const latestPayment = await db.payments.findLatestActiveByUser(req.userId)
    res.json({
      accountBalance: user.accountBalance || 0,
      cancellation: buildCancellationInfo(user, latestPayment),
    })
  } catch (err) {
    console.error('Plan cancellation info error:', err)
    res.status(500).json({ message: 'Failed to load plan cancellation info' })
  }
}

export async function cancelPlan(req, res) {
  try {
    const user = await db.users.findById(req.userId)
    if (!user) return res.status(404).json({ message: 'User not found' })

    if (!isPaidPlanActive(user)) {
      return res.status(400).json({ message: 'You do not have an active paid plan to close.' })
    }

    const latestPayment = await db.payments.findLatestActiveByUser(req.userId)
    const info = buildCancellationInfo(user, latestPayment)
    const now = new Date().toISOString()

    let refundPayment = null
    let updatedUser = user

    if (info.refundEligible && latestPayment) {
      await db.payments.markRefunded(latestPayment.id)
      refundPayment = await db.payments.createRefundRecord({
        id: uuid(),
        userId: req.userId,
        plan: latestPayment.plan,
        amount: latestPayment.amount,
        currency: latestPayment.currency,
        method: 'account_credit',
        transactionRef: `refund-${latestPayment.id}`,
        createdAt: now,
      })
      updatedUser = await db.users.creditAccount(req.userId, latestPayment.amount, now)
    }

    updatedUser = await db.users.cancelPlan(req.userId, now)

    const { password: _, ...safeUser } = updatedUser
    res.json({
      message: info.refundEligible
        ? `Plan closed. ₹${info.refundAmount} has been returned to your DocFlow account.`
        : 'Plan closed successfully. No refund applies after 7 days.',
      refund: info.refundEligible ? {
        amount: info.refundAmount,
        currency: info.refundCurrency,
        creditedToAccount: true,
        payment: refundPayment,
      } : null,
      user: safeUser,
    })
  } catch (err) {
    console.error('Plan cancellation error:', err)
    res.status(500).json({ message: 'Failed to close plan' })
  }
}

export async function initUpiPayment(req, res) {
  try {
    if (!isRazorpayConfigured()) {
      return res.status(503).json({
        message: 'Online payments are temporarily unavailable. Please try again later.',
        paymentConfigured: false,
      })
    }

    const { plan, amount, orderId, billingInterval = 'monthly' } = req.body
    const normalizedPlan = String(plan || '').toLowerCase()
    const cleanOrderId = String(orderId || '').trim()
    const interval = String(billingInterval || 'monthly').toLowerCase()

    const validation = validatePlanPayment(normalizedPlan, amount, interval)
    if (!validation.valid) {
      return res.status(400).json({ message: validation.message })
    }
    const planPrice = validation.price
    if (!cleanOrderId || cleanOrderId.length < 8) {
      return res.status(400).json({ message: 'Invalid payment reference' })
    }

    const user = await db.users.findById(req.userId)
    if (!user) return res.status(404).json({ message: 'User not found' })

    const existing = await db.payments.findByOrderRef(cleanOrderId, req.userId)
    if (existing && ['confirmed', 'renewed'].includes(existing.status)) {
      const { password: _, ...safeUser } = user
      return res.json({
        orderId: cleanOrderId,
        status: existing.status,
        alreadyPaid: true,
        user: safeUser,
        payment: existing,
        paymentConfigured: true,
        razorpayKeyId: getPublicKeyId(),
        razorpayOrderId: existing.gatewayOrderId,
      })
    }

    if (existing?.status === 'pending') {
      return res.json({
        orderId: cleanOrderId,
        status: 'pending',
        amount: planPrice,
        billingInterval: existing.billingInterval || interval,
        currency: 'INR',
        paymentConfigured: true,
        razorpayKeyId: getPublicKeyId(),
        razorpayOrderId: existing.gatewayOrderId,
      })
    }

    const razorpayOrder = await createOrder({
      amountInr: planPrice,
      receipt: cleanOrderId,
      notes: {
        userId: req.userId,
        plan: normalizedPlan,
        billingInterval: interval,
        orderRef: cleanOrderId,
      },
    })

    const now = new Date().toISOString()
    const pendingPayment = {
      id: uuid(),
      userId: req.userId,
      plan: normalizedPlan,
      amount: planPrice,
      billingInterval: interval,
      currency: 'INR',
      method: 'upi',
      orderRef: cleanOrderId,
      gatewayOrderId: razorpayOrder.id,
      transactionRef: `pending:${cleanOrderId}`,
      status: 'pending',
      createdAt: now,
    }

    try {
      await db.payments.create(pendingPayment)
    } catch (createErr) {
      // React Strict Mode can fire duplicate inits; return the existing pending session.
      if (createErr?.code === 11000) {
        const raced = await db.payments.findByOrderRef(cleanOrderId, req.userId)
        if (raced?.gatewayOrderId) {
          return res.json({
            orderId: cleanOrderId,
            status: 'pending',
            amount: planPrice,
            billingInterval: raced.billingInterval || interval,
            currency: 'INR',
            paymentConfigured: true,
            razorpayKeyId: getPublicKeyId(),
            razorpayOrderId: raced.gatewayOrderId,
          })
        }
      }
      throw createErr
    }

    res.json({
      orderId: cleanOrderId,
      status: 'pending',
      amount: planPrice,
      billingInterval: interval,
      currency: 'INR',
      paymentConfigured: true,
      razorpayKeyId: getPublicKeyId(),
      razorpayOrderId: razorpayOrder.id,
    })
  } catch (err) {
    console.error('UPI payment init error:', err)
    res.status(500).json({ message: 'Failed to start UPI checkout' })
  }
}

export async function getUpiPaymentStatus(req, res) {
  try {
    const orderId = String(req.params.orderId || '').trim()
    if (!orderId) return res.status(400).json({ message: 'Missing order reference' })

    const payment = await db.payments.findByOrderRef(orderId, req.userId)
    if (!payment) {
      return res.status(404).json({ status: 'not_found', message: 'Payment session not found' })
    }

    const user = await db.users.findById(req.userId)
    const isActive = isPaidPlanActive(user) && user?.plan === payment.plan

    if (['confirmed', 'renewed'].includes(payment.status) || isActive) {
      const { password: _, ...safeUser } = user
      return res.json({
        orderId,
        status: payment.status === 'pending' && isActive ? 'confirmed' : payment.status,
        payment,
        user: safeUser,
        planActive: isActive,
      })
    }

    if (payment.status === 'pending' && isRazorpayConfigured()) {
      try {
        const synced = await syncPendingPaymentFromGateway(payment, user)
        if (synced) {
          const { password: _, ...safeUser } = synced.updatedUser
          return res.json({
            orderId,
            status: synced.paymentStatus,
            payment: synced.savedPayment,
            user: safeUser,
            planActive: true,
            verified: true,
          })
        }
      } catch (err) {
        console.error('Payment sync error:', err)
      }
    }

    res.json({
      orderId,
      status: payment.status,
      payment: payment.status === 'pending'
        ? {
          id: payment.id,
          plan: payment.plan,
          amount: payment.amount,
          billingInterval: payment.billingInterval || null,
          gatewayOrderId: payment.gatewayOrderId,
        }
        : payment,
      planActive: false,
    })
  } catch (err) {
    console.error('UPI payment status error:', err)
    res.status(500).json({ message: 'Failed to check payment status' })
  }
}

export async function verifyRazorpayPayment(req, res) {
  try {
    if (!isRazorpayConfigured()) {
      return res.status(503).json({ message: 'Payment gateway is not configured' })
    }

    const { orderId, razorpayPaymentId, razorpaySignature } = req.body
    const cleanOrderId = String(orderId || '').trim()
    const paymentId = String(razorpayPaymentId || '').trim()
    const signature = String(razorpaySignature || '').trim()

    if (!cleanOrderId || !paymentId || !signature) {
      return res.status(400).json({ message: 'Missing payment verification details' })
    }

    const pending = await db.payments.findByOrderRef(cleanOrderId, req.userId)
    if (!pending) {
      return res.status(404).json({ message: 'Payment session not found' })
    }

    if (['confirmed', 'renewed'].includes(pending.status)) {
      const user = await db.users.findById(req.userId)
      const { password: _, ...safeUser } = user
      return res.json({
        message: `${pending.plan === 'pro' ? 'Pro' : 'Team'} plan is already active`,
        payment: pending,
        user: safeUser,
        status: pending.status,
      })
    }

    if (!pending.gatewayOrderId) {
      return res.status(400).json({ message: 'This payment session cannot be verified online' })
    }

    const signatureValid = verifyPaymentSignature({
      orderId: pending.gatewayOrderId,
      paymentId,
      signature,
    })
    if (!signatureValid) {
      return res.status(400).json({ message: 'Payment verification failed. Invalid signature.' })
    }

    const gatewayPayment = await fetchPayment(paymentId)
    if (!isPaymentCaptured(gatewayPayment, pending.amount)) {
      return res.status(402).json({
        message: 'Payment is not completed yet. Finish payment in your UPI app and try again.',
        status: gatewayPayment?.status || 'unknown',
      })
    }

    if (gatewayPayment.order_id !== pending.gatewayOrderId) {
      return res.status(400).json({ message: 'Payment does not match this checkout order' })
    }

    const user = await db.users.findById(req.userId)
    if (!user) return res.status(404).json({ message: 'User not found' })

    const result = await finalizeVerifiedPayment(user, pending, gatewayPayment)
    const { password: _, ...safeUser } = result.updatedUser

    res.json({
      message: result.renewCurrentPlan
        ? `${result.normalizedPlan === 'pro' ? 'Pro' : 'Team'} plan renewed`
        : `${result.normalizedPlan === 'pro' ? 'Pro' : 'Team'} plan activated`,
      payment: result.savedPayment,
      user: safeUser,
      status: result.paymentStatus,
      verified: true,
    })
  } catch (err) {
    console.error('Razorpay payment verification error:', err)
    if (err?.code === 11000 || err?.statusCode === 409) {
      return res.status(409).json({ message: sanitizeUserMessage(err.message, 'This payment has already been processed.') })
    }
    res.status(err.statusCode || 500).json({ message: sanitizeUserMessage(err.message, 'We could not verify your payment. Please try again.') })
  }
}

export async function confirmUpiPayment(req, res) {
  return res.status(400).json({
    message: 'Manual UPI reference IDs are no longer accepted. Pay using the secure checkout button and complete payment in your UPI app.',
    requiresGatewayVerification: true,
  })
}
