import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { AnimatePresence, motion } from 'framer-motion'
import { Eye, EyeOff, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { Modal } from '../ui/UIComponents.jsx'
import OtpSentBanner from '../ui/OtpSentBanner.jsx'
import api from '../../services/api.js'
import { setCredentials } from '../../redux/slices/authSlice.js'
import { fetchUserStats } from '../../redux/slices/statsSlice.js'
import { COOKIE_SESSION } from '../../utils/authSession.js'
import { getUserErrorMessage } from '../../utils/userError.js'
import { validatePasswordClient } from '../../utils/passwordPolicy.js'
import { migratePendingCheckoutFromBrowser } from '../../services/userDataService.js'

export default function AuthPromptModal({ open, onClose, onAuthenticated }) {
  const dispatch = useDispatch()
  const [mode, setMode] = useState('login')
  const [signupStep, setSignupStep] = useState('details')
  const [loading, setLoading] = useState(false)
  const [showPass, setShowPass] = useState(false)
  const [otp, setOtp] = useState('')
  const [resendIn, setResendIn] = useState(0)
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [otpMeta, setOtpMeta] = useState(null)

  useEffect(() => {
    if (!open) return
    setMode('login')
    setSignupStep('details')
    setOtp('')
    setResendIn(0)
    setOtpMeta(null)
    setShowPass(false)
  }, [open])

  useEffect(() => {
    if (resendIn <= 0) return
    const timer = setInterval(() => setResendIn(v => Math.max(0, v - 1)), 1000)
    return () => clearInterval(timer)
  }, [resendIn])

  const finishAuth = async (user) => {
    dispatch(setCredentials({ user, token: COOKIE_SESSION }))
    dispatch(fetchUserStats({ silent: false }))
    await migratePendingCheckoutFromBrowser().catch(() => {})
    onClose()
    onAuthenticated?.()
    toast.success('Signed in! Your download is ready.')
  }

  const handleLogin = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      const { data } = await api.post('/auth/login', form)
      await finishAuth(data.user)
    } catch (err) {
      toast.error(getUserErrorMessage(err, 'auth'))
    } finally {
      setLoading(false)
    }
  }

  const sendSignupOtp = async () => {
    const cleanName = form.name.trim()
    const cleanEmail = form.email.trim()

    if (!cleanName || !cleanEmail || !form.password) {
      toast.error('Fill in name, email and password first')
      return
    }
    const passwordError = validatePasswordClient(form.password)
    if (passwordError) {
      toast.error(passwordError)
      return
    }

    setLoading(true)
    try {
      const { data } = await api.post('/auth/send-otp', { email: cleanEmail, purpose: 'signup' })
      setOtpMeta({
        gmailUrl: data.gmailUrl,
        sentAt: data.sentAt,
        delivered: data.delivered,
        devMode: data.devMode,
        devOtp: data.devOtp,
        expiresInSeconds: data.expiresInSeconds,
      })
      toast.success(data.delivered ? 'OTP sent! Check your email.' : 'OTP ready — use the code shown below.')
      setSignupStep('verify')
      setResendIn(60)
    } catch (err) {
      toast.error(getUserErrorMessage(err, 'auth'))
    } finally {
      setLoading(false)
    }
  }

  const handleSignup = async (e) => {
    e.preventDefault()

    if (!/^\d{6}$/.test(otp.trim())) {
      toast.error('Enter the 6-digit OTP from your email')
      return
    }

    setLoading(true)
    try {
      const { data } = await api.post('/auth/signup', {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        otp: otp.trim(),
      })
      await finishAuth(data.user)
    } catch (err) {
      toast.error(getUserErrorMessage(err, 'auth'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Sign in to download" size="md">
      <p className="text-sm text-gray-600 leading-relaxed mb-4">
        Log in or create a free account to download your file. You stay on this tool — no page redirect.
      </p>

      <div className="flex bg-gray-100 rounded-xl p-1 mb-4">
        {['login', 'signup'].map(m => (
          <button
            key={m}
            type="button"
            onClick={() => {
              setMode(m)
              setSignupStep('details')
              setOtp('')
            }}
            className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all duration-200 capitalize ${
              mode === m ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {m === 'login' ? 'Login' : 'Sign Up'}
          </button>
        ))}
      </div>

      {mode === 'login' ? (
        <form onSubmit={handleLogin} className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <input
              type="email"
              placeholder="you@example.com"
              required
              value={form.email}
              onChange={e => setForm({ ...form, email: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="block text-sm font-medium text-gray-700">Password</label>
              <Link to="/forgot-password" onClick={onClose} className="text-xs font-semibold text-emerald-600 hover:underline">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                placeholder="••••••••"
                required
                minLength={8}
                value={form.password}
                onChange={e => setForm({ ...form, password: e.target.value })}
                className="input-field pr-12"
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
          <button type="submit" disabled={loading} className="w-full btn-primary justify-center py-3 rounded-xl disabled:opacity-60">
            {loading ? <><Loader2 size={16} className="animate-spin" /> Signing in...</> : 'Login & Download'}
          </button>
        </form>
      ) : (
        <form
          onSubmit={signupStep === 'verify' ? handleSignup : (e) => { e.preventDefault(); sendSignupOtp() }}
          className="space-y-3"
        >
          <AnimatePresence mode="wait">
            {signupStep === 'details' ? (
              <motion.div key="details" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    placeholder="John Doe"
                    required
                    value={form.name}
                    onChange={e => setForm({ ...form, name: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                  <input
                    type="email"
                    placeholder="you@gmail.com"
                    required
                    value={form.email}
                    onChange={e => setForm({ ...form, email: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
                  <div className="relative">
                    <input
                      type={showPass ? 'text' : 'password'}
                      placeholder="••••••••"
                      required
                      minLength={8}
                      value={form.password}
                      onChange={e => setForm({ ...form, password: e.target.value })}
                      className="input-field pr-12"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass(!showPass)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
                <button type="submit" disabled={loading} className="w-full btn-primary justify-center py-3 rounded-xl disabled:opacity-60">
                  {loading ? <><Loader2 size={16} className="animate-spin" /> Sending OTP...</> : 'Send OTP'}
                </button>
              </motion.div>
            ) : (
              <motion.div key="verify" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-3">
                <OtpSentBanner
                  email={form.email.trim()}
                  otpMeta={otpMeta}
                  expiresInSeconds={otpMeta?.expiresInSeconds || 600}
                />
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">6-digit OTP</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={otp}
                    onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="123456"
                    className="input-field text-center text-lg tracking-[0.4em]"
                  />
                </div>
                <button type="submit" disabled={loading} className="w-full btn-primary justify-center py-3 rounded-xl disabled:opacity-60">
                  {loading ? <><Loader2 size={16} className="animate-spin" /> Creating account...</> : 'Sign Up & Download'}
                </button>
                <button
                  type="button"
                  disabled={loading || resendIn > 0}
                  onClick={sendSignupOtp}
                  className="w-full text-sm font-semibold text-emerald-600 disabled:text-gray-400"
                >
                  {resendIn > 0 ? `Resend OTP in ${resendIn}s` : 'Resend OTP'}
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </form>
      )}
    </Modal>
  )
}
