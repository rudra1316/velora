const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PASSWORD_RE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,128}$/

export function validateEmail(email) {
  const normalized = String(email || '').toLowerCase().trim()
  if (!normalized || normalized.length > 254 || !EMAIL_RE.test(normalized)) {
    return { valid: false, message: 'Enter a valid email address' }
  }
  return { valid: true, value: normalized }
}

export function validatePassword(password, fieldName = 'Password') {
  const value = String(password || '')
  if (!PASSWORD_RE.test(value)) {
    return {
      valid: false,
      message: `${fieldName} must be 8–128 characters with uppercase, lowercase, and a number`,
    }
  }
  return { valid: true, value }
}

export function validateName(name) {
  const value = String(name || '').trim()
  if (!value || value.length < 2 || value.length > 100) {
    return { valid: false, message: 'Name must be 2–100 characters' }
  }
  return { valid: true, value }
}

export function validateOtp(otp) {
  const value = String(otp || '').trim()
  if (!/^\d{6}$/.test(value)) {
    return { valid: false, message: 'Enter a valid 6-digit OTP' }
  }
  return { valid: true, value }
}

export function clampString(value, max = 5000) {
  return String(value ?? '').slice(0, max)
}

export function validateMessagesArray(messages, maxMessages = 50, maxLength = 8000) {
  if (!Array.isArray(messages)) {
    return { valid: false, message: 'Messages must be an array' }
  }
  if (messages.length > maxMessages) {
    return { valid: false, message: `Maximum ${maxMessages} messages allowed` }
  }
  const sanitized = messages.map(msg => ({
    role: ['user', 'assistant', 'system'].includes(msg?.role) ? msg.role : 'user',
    text: clampString(msg?.text ?? msg?.content, maxLength),
  }))
  return { valid: true, value: sanitized }
}
