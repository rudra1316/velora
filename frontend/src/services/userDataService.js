import api from './api.js'

export async function loadUserProfile() {
  const res = await api.get('/auth/me')
  return res.data.user
}

export async function loadPersonalSignature() {
  try {
    const res = await api.get('/user/signature')
    return res.data.signature
  } catch (_) {
    return null
  }
}

export async function savePersonalSignature(signature) {
  const res = await api.put('/user/signature', { signature })
  return res.data.signature
}

export async function deletePersonalSignature() {
  await api.delete('/user/signature')
}

export async function loadUserPreferences() {
  try {
    const res = await api.get('/user/preferences')
    return res.data
  } catch (_) {
    return { pendingUpiPlan: null }
  }
}

export async function savePendingCheckout(pendingUpiPlan) {
  const res = await api.put('/user/preferences/pending-checkout', pendingUpiPlan)
  return res.data.pendingUpiPlan
}

export async function clearPendingCheckout() {
  await api.delete('/user/preferences/pending-checkout')
}

export async function migratePendingCheckoutFromBrowser() {
  const raw = localStorage.getItem('pendingUpiPlan')
  if (!raw) return null

  try {
    const pending = JSON.parse(raw)
    if (!pending?.plan) {
      localStorage.removeItem('pendingUpiPlan')
      return null
    }
    const saved = await savePendingCheckout(pending)
    localStorage.removeItem('pendingUpiPlan')
    return saved
  } catch (_) {
    localStorage.removeItem('pendingUpiPlan')
    return null
  }
}
