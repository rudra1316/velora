export const PASSWORD_RULE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,128}$/

export function validatePasswordClient(password) {
  if (!PASSWORD_RULE.test(String(password || ''))) {
    return 'Password must be 8+ characters with uppercase, lowercase, and a number'
  }
  return null
}

export const isDevMode = import.meta.env.DEV
