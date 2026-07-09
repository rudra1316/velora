const TECHNICAL_PATTERNS = [
  /port\s*\d+/i,
  /\bbackend\b/i,
  /\.env\b/i,
  /localhost/i,
  /127\.0\.0\.1/i,
  /ECONNREFUSED/i,
  /ENOTFOUND/i,
  /ETIMEDOUT/i,
  /network error/i,
  /axios/i,
  /razorpay_key/i,
  /smtp_/i,
  /mongodb/i,
  /npm run/i,
  /start the/i,
  /not running/i,
  /gateway is not configured/i,
  /WinAnsi cannot encode/i,
  /cannot encode/i,
  /not configured on the server/i,
]

const CONTEXT_FALLBACKS = {
  default: 'Something went wrong. Please try again.',
  payment: 'We could not complete your payment right now. Please try again in a moment.',
  paymentInit: 'We could not prepare your checkout session. Please check your connection and try again.',
  paymentVerify: 'We could not verify your payment. If an amount was deducted, it will be refunded automatically.',
  paymentCheckout: 'We could not open secure checkout. Please refresh the page and try again.',
  paymentUnavailable: 'Online payments are temporarily unavailable. Please try again later.',
  conversion: 'We could not complete this conversion. Please try again with a different file.',
  conversionUnicode: 'We could not render some characters in this file. Please try again — Indian language support has been improved.',
  upload: 'We could not upload your file. Please try again.',
  pdf: 'We could not process your PDF. Please try again.',
  auth: 'We could not complete this request. Please try again.',
  settings: 'We could not save your changes. Please try again.',
  profileImage: 'Please upload an image less than 1 MB.',
  ai: 'Our AI service is temporarily unavailable. Please try again shortly.',
  download: 'We could not download your file. Please try again.',
}

function isTechnicalMessage(message) {
  const text = String(message || '').trim()
  if (!text) return true
  if (text.length > 180) return true
  return TECHNICAL_PATTERNS.some(pattern => pattern.test(text))
}

export function sanitizeUserMessage(message, fallback = CONTEXT_FALLBACKS.default) {
  const text = String(message || '').trim()
  if (!text || isTechnicalMessage(text)) return fallback
  return text
}

function isNetworkError(err) {
  if (!err) return false
  if (err.code === 'ECONNABORTED') return true
  if (err.message === 'Network Error') return true
  if (err.request && !err.response) return true
  return false
}

function statusFallback(status, context) {
  if (status === 401) return 'Your session has expired. Please sign in again.'
  if (status === 403) return 'You do not have permission to perform this action.'
  if (status === 404) return 'The requested item could not be found.'
  if (status === 413) return CONTEXT_FALLBACKS.profileImage
  if (status === 429) return 'Too many requests. Please wait a moment and try again.'
  if (status === 503) {
    if (context.startsWith('payment')) return CONTEXT_FALLBACKS.paymentUnavailable
    return 'This service is temporarily unavailable. Please try again later.'
  }
  if (status >= 500) return CONTEXT_FALLBACKS[context] || CONTEXT_FALLBACKS.default
  return CONTEXT_FALLBACKS[context] || CONTEXT_FALLBACKS.default
}

export function getUserErrorMessage(err, context = 'default') {
  if (!err) return CONTEXT_FALLBACKS[context] || CONTEXT_FALLBACKS.default

  if (isNetworkError(err)) {
    if (context.startsWith('payment')) return CONTEXT_FALLBACKS.paymentInit
    return 'We could not reach our servers. Please check your internet connection and try again.'
  }

  const apiMessage = err.response?.data?.message
    || err.response?.data?.error
    || err.userMessage

  if (apiMessage) {
    return sanitizeUserMessage(
      apiMessage,
      statusFallback(err.response?.status, context),
    )
  }

  if (err.message) {
    return sanitizeUserMessage(
      err.message,
      statusFallback(err.response?.status, context),
    )
  }

  return statusFallback(err.response?.status, context)
}
