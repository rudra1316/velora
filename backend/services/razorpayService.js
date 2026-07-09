import Razorpay from 'razorpay'
import crypto from 'crypto'

let client = null

function getClient() {
  if (!isRazorpayConfigured()) return null
  if (!client) {
    client = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    })
  }
  return client
}

export function isRazorpayConfigured() {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET)
}

export function getPublicKeyId() {
  return process.env.RAZORPAY_KEY_ID || null
}

export async function createOrder({ amountInr, receipt, notes = {} }) {
  const razorpay = getClient()
  if (!razorpay) throw new Error('Payment gateway is not configured')

  return razorpay.orders.create({
    amount: Math.round(Number(amountInr) * 100),
    currency: 'INR',
    receipt: String(receipt).slice(0, 40),
    notes,
  })
}

export function verifyPaymentSignature({ orderId, paymentId, signature }) {
  if (!isRazorpayConfigured()) return false
  const body = `${orderId}|${paymentId}`
  const expected = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(body)
    .digest('hex')

  try {
    const expectedBuf = Buffer.from(expected, 'utf8')
    const signatureBuf = Buffer.from(String(signature || ''), 'utf8')
    if (expectedBuf.length !== signatureBuf.length) return false
    return crypto.timingSafeEqual(expectedBuf, signatureBuf)
  } catch (_) {
    return false
  }
}

export async function fetchPayment(paymentId) {
  const razorpay = getClient()
  if (!razorpay) throw new Error('Payment gateway is not configured')
  return razorpay.payments.fetch(paymentId)
}

export async function findCapturedPaymentForOrder(gatewayOrderId, expectedAmountInr) {
  const razorpay = getClient()
  if (!razorpay || !gatewayOrderId) return null

  const response = await razorpay.orders.fetchPayments(gatewayOrderId)
  const expectedPaise = Math.round(Number(expectedAmountInr) * 100)
  const items = response?.items || []

  return items.find(payment =>
    payment.status === 'captured'
    && payment.order_id === gatewayOrderId
    && Number(payment.amount) === expectedPaise
  ) || null
}

export function isPaymentCaptured(payment, expectedAmountInr) {
  if (!payment) return false
  const expectedPaise = Math.round(Number(expectedAmountInr) * 100)
  return payment.status === 'captured'
    && Number(payment.amount) === expectedPaise
    && payment.currency === 'INR'
}
