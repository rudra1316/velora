export const COOKIE_SESSION = 'cookie-session'
export const DEMO_TOKEN = 'demo-session'

export const DEMO_USER = {
  id: 'demo',
  name: 'Demo User',
  email: 'demo@velora.app',
  isDemo: true,
}

export function isDemoUser(user) {
  return Boolean(user?.isDemo || user?.id === 'demo')
}

export function isLoggedInSession(token, user) {
  return Boolean(user?.id && token && !isDemoUser(user))
}

export function hasAppAccess(token, user) {
  return isLoggedInSession(token, user) || (isDemoUser(user) && token === DEMO_TOKEN)
}

export function resolveSessionToken(token) {
  return token || COOKIE_SESSION
}
