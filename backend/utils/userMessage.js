const TECHNICAL_PATTERNS = [
  /port\s*\d+/i,
  /\bbackend\b/i,
  /\.env\b/i,
  /localhost/i,
  /127\.0\.0\.1/i,
  /ECONNREFUSED/i,
  /ENOTFOUND/i,
  /ETIMEDOUT/i,
  /smtp_/i,
  /razorpay_key/i,
  /mongodb/i,
  /npm run/i,
  /not configured/i,
  /gateway is not configured/i,
]

export function sanitizeUserMessage(message, fallback = 'Something went wrong. Please try again.') {
  const text = String(message || '').trim()
  if (!text) return fallback
  if (text.length > 180) return fallback
  if (TECHNICAL_PATTERNS.some(pattern => pattern.test(text))) return fallback
  return text
}
