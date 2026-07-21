import { useState, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useDispatch, useSelector } from 'react-redux'
import { setCredentials } from '../redux/slices/authSlice.js'
import { fetchUserStats } from '../redux/slices/statsSlice.js'
import { Eye, EyeOff, Loader2, Sparkles } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../services/api.js'
import { getUserErrorMessage } from '../utils/userError.js'
import { validatePasswordClient } from '../utils/passwordPolicy.js'
import { COOKIE_SESSION, isDemoUser } from '../utils/authSession.js'
import { migratePendingCheckoutFromBrowser } from '../services/userDataService.js'
import OtpSentBanner from '../components/ui/OtpSentBanner.jsx'
import VeloraLogo from '../components/brand/VeloraLogo.jsx'
import AuthShowcase from '../components/auth/AuthShowcase.jsx'
import { startDemoSession } from '../redux/slices/authSlice.js'

export default function AuthPage() {
  const [searchParams] = useSearchParams()
  const initialMode = searchParams.get('mode') === 'signup' ? 'signup' : 'login'
  const [mode, setMode] = useState(initialMode)
  const [signupStep, setSignupStep] = useState('details')
  const [loading, setLoading] = useState(false)
  const [showPass, setShowPass] = useState(false)
  const [otp, setOtp] = useState('')
  const [resendIn, setResendIn] = useState(0)
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [otpMeta, setOtpMeta] = useState(null)
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { token, user } = useSelector(state => state.auth)

  const isLoggedIn = Boolean(token && user?.id && !isDemoUser(user))

  useEffect(() => {
    const urlMode = searchParams.get('mode') === 'signup' ? 'signup' : 'login'
    setMode(urlMode)
  }, [searchParams])

  useEffect(() => {
    if (isLoggedIn) {
      navigate('/dashboard', { replace: true })
    }
  }, [isLoggedIn, navigate])

  useEffect(() => {
    if (resendIn <= 0) return
    const timer = setInterval(() => setResendIn(v => Math.max(0, v - 1)), 1000)
    return () => clearInterval(timer)
  }, [resendIn])

  useEffect(() => {
    setSignupStep('details')
    setOtp('')
    setResendIn(0)
    setOtpMeta(null)
  }, [mode])

  const handleLogin = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      const { data } = await api.post('/auth/login', form)
      dispatch(setCredentials({ user: data.user, token: COOKIE_SESSION }))
      dispatch(fetchUserStats({ silent: false }))
      await migratePendingCheckoutFromBrowser().catch(() => {})
      toast.success('Welcome back!')
      navigate('/dashboard', { replace: true })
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
      toast.success(data.delivered ? 'OTP sent! Open Gmail to check your inbox.' : 'OTP ready — use the code shown below.')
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
      dispatch(setCredentials({ user: data.user, token: COOKIE_SESSION }))
      dispatch(fetchUserStats({ silent: false }))
      await migratePendingCheckoutFromBrowser().catch(() => {})
      toast.success('Account created!')
      navigate('/dashboard', { replace: true })
    } catch (err) {
      toast.error(getUserErrorMessage(err, 'auth'))
    } finally {
      setLoading(false)
    }
  }

  const handleCreateDemo = () => {
    dispatch(startDemoSession())
    toast.success('Demo account created! Explore all tools for free.')
    navigate('/dashboard', { replace: true })
  }

  return (
    <div className="min-h-screen gradient-bg-hero mesh-bg flex">
      <AuthShowcase />

      <div className="flex-1 flex flex-col items-center justify-center px-4 py-6 sm:p-8 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="w-full max-w-md">
          <motion.div key={mode} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.35 }}>
            <div className="mb-8 text-center">
              <div className="flex justify-center mb-5">
                <Link to="/" className="inline-flex rounded-2xl transition-opacity hover:opacity-90">
                  <VeloraLogo size="xl" />
                </Link>
              </div>
              <h1 className="font-display text-3xl font-bold text-gray-900 mb-2">
                {mode === 'login' ? 'Welcome back' : 'Create account'}
              </h1>
              <p className="text-gray-500 text-sm">
                {mode === 'login' ? 'Sign in to your Velora workspace' : 'Verify your Gmail with OTP to sign up'}
              </p>
            </div>

            <div className="flex bg-gray-100 rounded-xl p-1 mb-6">
              {['login', 'signup'].map(m => (
                <button key={m} type="button" onClick={() => {
                  setMode(m)
                  navigate(m === 'signup' ? '/auth?mode=signup' : '/auth?mode=login', { replace: true })
                }}
                  className={`flex-1 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 capitalize ${
                    mode === m ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                  }`}>
                  {m === 'login' ? 'Sign In' : 'Sign Up'}
                </button>
              ))}
            </div>

            {mode === 'login' ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Email</label>
                  <input type="email" placeholder="you@example.com" required
                    value={form.email} onChange={e => setForm({ ...form, email: e.target.value })}
                    className="input-field" />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="block text-sm font-medium text-gray-700">Password</label>
                    <Link to="/forgot-password" className="text-xs font-semibold text-emerald-600 hover:underline">
                      Forgot password?
                    </Link>
                  </div>
                  <div className="relative">
                    <input type={showPass ? 'text' : 'password'} placeholder="••••••••" required minLength={8}
                      value={form.password} onChange={e => setForm({ ...form, password: e.target.value })}
                      className="input-field pr-12" />
                    <button type="button" onClick={() => setShowPass(!showPass)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors">
                      {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <button type="submit" disabled={loading}
                  className="w-full btn-primary justify-center py-3.5 text-base rounded-xl mt-2 disabled:opacity-60">
                  {loading ? <><Loader2 size={16} className="animate-spin" /> Processing...</> : 'Sign In'}
                </button>
              </form>
            ) : (
              <form onSubmit={signupStep === 'verify' ? handleSignup : (e) => { e.preventDefault(); sendSignupOtp() }}
                className="space-y-4">
                <AnimatePresence>
                  {signupStep === 'details' ? (
                    <motion.div key="details" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Full Name</label>
                        <input type="text" placeholder="John Doe" required
                          value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
                          className="input-field" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Email</label>
                        <input type="email" placeholder="you@gmail.com" required
                          value={form.email} onChange={e => setForm({ ...form, email: e.target.value })}
                          className="input-field" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Password</label>
                        <div className="relative">
                          <input type={showPass ? 'text' : 'password'} placeholder="••••••••" required minLength={8}
                            value={form.password} onChange={e => setForm({ ...form, password: e.target.value })}
                            className="input-field pr-12" />
                          <button type="button" onClick={() => setShowPass(!showPass)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors">
                            {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                        </div>
                      </div>
                      <button type="submit" disabled={loading}
                        className="w-full btn-primary justify-center py-3.5 text-base rounded-xl disabled:opacity-60">
                        {loading ? <><Loader2 size={16} className="animate-spin" /> Sending OTP...</> : 'Send OTP to Email'}
                      </button>
                    </motion.div>
                  ) : (
                    <motion.div key="verify" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-4">
                      <OtpSentBanner
                        email={form.email.trim()}
                        otpMeta={otpMeta}
                        expiresInSeconds={otpMeta?.expiresInSeconds || 600}
                      />
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">6-digit OTP</label>
                        <input type="text" inputMode="numeric" maxLength={6} required
                          value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="123456" className="input-field text-center text-lg tracking-[0.4em]" />
                      </div>
                      <button type="submit" disabled={loading}
                        className="w-full btn-primary justify-center py-3.5 text-base rounded-xl disabled:opacity-60">
                        {loading ? <><Loader2 size={16} className="animate-spin" /> Creating account...</> : 'Verify OTP & Create Account'}
                      </button>
                      <button type="button" disabled={loading || resendIn > 0} onClick={sendSignupOtp}
                        className="w-full text-sm font-semibold text-emerald-600 disabled:text-gray-400">
                        {resendIn > 0 ? `Resend OTP in ${resendIn}s` : 'Resend OTP'}
                      </button>
                      <button type="button" onClick={() => setSignupStep('details')}
                        className="w-full text-sm text-gray-500 hover:text-gray-700">
                        Edit details
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </form>
            )}

            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-200" />
              </div>
              <div className="relative flex justify-center text-xs uppercase tracking-wide">
                <span className="bg-white px-3 text-gray-400">or</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCreateDemo}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border-2 border-emerald-600 bg-white px-4 py-3.5 text-base font-bold text-emerald-700 hover:bg-emerald-50 transition-colors"
            >
              <Sparkles size={18} />
              Create Demo Account
            </button>
            <p className="mt-3 text-center text-xs text-gray-500">
              Try all tools instantly — no email required. Sign in later to download files.
            </p>

          </motion.div>
        </div>
      </div>
    </div>
  )
}
