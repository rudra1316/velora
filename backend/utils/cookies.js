const AUTH_COOKIE = 'velora_session'
const isProduction = process.env.NODE_ENV === 'production'
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000

export function getAuthCookieName() {
  return AUTH_COOKIE
}

export function setAuthCookie(res, token) {
  res.cookie(AUTH_COOKIE, token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    maxAge: SEVEN_DAYS_MS,
    path: '/',
  })
}

export function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/',
  })
}

export function extractAuthToken(req) {
  if (req.cookies?.[AUTH_COOKIE]) {
    return req.cookies[AUTH_COOKIE]
  }

  const header = req.headers.authorization
  if (header?.startsWith('Bearer ')) {
    return header.slice(7)
  }

  return null
}
