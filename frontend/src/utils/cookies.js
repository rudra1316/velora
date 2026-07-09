const CONSENT_COOKIE = 'velora_cookie_consent'
const CONSENT_MAX_AGE_DAYS = 365

function readCookie(name) {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`))
  return match ? decodeURIComponent(match[1]) : null
}

export function hasCookieConsent() {
  return readCookie(CONSENT_COOKIE) === 'accepted'
}

export function setCookieConsent() {
  const maxAge = CONSENT_MAX_AGE_DAYS * 24 * 60 * 60
  const secure = window.location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = `${CONSENT_COOKIE}=accepted; Max-Age=${maxAge}; Path=/; SameSite=Lax${secure}`
}

export function getConsentCookieName() {
  return CONSENT_COOKIE
}
