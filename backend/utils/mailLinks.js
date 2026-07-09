export function buildGmailUrl(email) {
  const normalized = String(email || '').toLowerCase().trim()
  const domain = normalized.split('@')[1] || ''
  const search = encodeURIComponent('Velora verification')

  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    return `https://mail.google.com/mail/u/0/#search/${search}`
  }

  return 'https://mail.google.com/mail/u/0/#inbox'
}

export const GOOGLE_APP_PASSWORD_URL = 'https://myaccount.google.com/apppasswords'
