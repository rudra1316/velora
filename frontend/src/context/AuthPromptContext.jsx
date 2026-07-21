import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import toast from 'react-hot-toast'
import AuthPromptModal from '../components/auth/AuthPromptModal.jsx'
import { isDemoUser } from '../utils/authSession.js'

const AuthPromptContext = createContext(null)

export function AuthPromptProvider({ children }) {
  const user = useSelector(s => s.auth.user)
  const [open, setOpen] = useState(false)
  const pendingRetryRef = useRef(null)
  const isDemo = isDemoUser(user)

  const runPendingRetry = useCallback(() => {
    const retry = pendingRetryRef.current
    pendingRetryRef.current = null
    if (retry) {
      window.setTimeout(() => retry(), 0)
    }
  }, [])

  const promptAuthIfDemo = useCallback((retryAction) => {
    if (!isDemoUser(user)) return false
    if (typeof retryAction === 'function') {
      pendingRetryRef.current = retryAction
    }
    setOpen(true)
    toast('Sign in or create an account to download files', { icon: '🔒' })
    return true
  }, [user])

  useEffect(() => {
    if (open && !isDemoUser(user)) {
      setOpen(false)
    }
  }, [user, open])

  const value = useMemo(() => ({
    promptAuthIfDemo,
    isDemo,
  }), [promptAuthIfDemo, isDemo])

  return (
    <AuthPromptContext.Provider value={value}>
      {children}
      <AuthPromptModal
        open={open}
        onClose={() => {
          pendingRetryRef.current = null
          setOpen(false)
        }}
        onAuthenticated={runPendingRetry}
      />
    </AuthPromptContext.Provider>
  )
}

export default function useAuthPrompt() {
  const context = useContext(AuthPromptContext)
  if (!context) {
    throw new Error('useAuthPrompt must be used within AuthPromptProvider')
  }
  return context
}
