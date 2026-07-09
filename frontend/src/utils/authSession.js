export const COOKIE_SESSION = 'cookie-session'

export function isLoggedInSession(token, user) {
  return Boolean(user?.id && token)
}

export function resolveSessionToken(token) {
  return token || COOKIE_SESSION
}
