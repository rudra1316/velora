const ALLOWED_IMAGE_PREFIXES = ['/uploads/', 'data:image/jpeg', 'data:image/png', 'data:image/webp', 'data:image/gif']

export function isSafeImageUrl(url) {
  if (!url || typeof url !== 'string') return false
  const trimmed = url.trim()
  if (!trimmed) return false

  if (ALLOWED_IMAGE_PREFIXES.some(prefix => trimmed.startsWith(prefix))) {
    return true
  }

  try {
    const parsed = new URL(trimmed, window.location.origin)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false
    if (parsed.protocol === 'http:' && parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
      return false
    }
    return parsed.origin === window.location.origin
      || parsed.hostname.endsWith('.googleusercontent.com')
  } catch (_) {
    return false
  }
}

export function isSafeExternalUrl(url, allowedHosts = ['mail.google.com']) {
  if (!url || typeof url !== 'string') return false
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:') return false
    return allowedHosts.some(host => parsed.hostname === host || parsed.hostname.endsWith(`.${host}`))
  } catch (_) {
    return false
  }
}

export function sanitizeImageUrl(url, fallback = '') {
  return isSafeImageUrl(url) ? url : fallback
}
