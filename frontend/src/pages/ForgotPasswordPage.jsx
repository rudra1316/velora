import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import {
  ArrowLeft, Loader2, Mail, Lock, Eye, EyeOff,
} from 'lucide-react'
import api from '../services/api.js'
import { getUserErrorMessage } from '../utils/userError.js'
import { validatePasswordClient } from '../utils/passwordPolicy.js'
import OtpSentBanner from '../components/ui/OtpSentBanner.jsx'
import VeloraLogo from '../components/brand/VeloraLogo.jsx'

export default function ForgotPasswordPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState('email')
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [resendIn, setResendIn] = useState(0)
  const [otpMeta, setOtpMeta] = useState(null)

  useEffect(() => {
    if (resendIn <= 0) return
    const timer = setInterval(() => setResendIn(v => Math.max(0, v - 1)), 1000)
    return () => clearInterval(timer)
  }, [resendIn])

  const sendOtp = async () => {
    const cleanEmail = email.trim()
    if (!cleanEmail) {
      toast.error('Enter your email')
      return
    }

    setLoading(true)
    try {
      const { data } = await api.post('/auth/send-otp', { email: cleanEmail, purpose: 'forgot_password' })
      setOtpMeta({
        gmailUrl: data.gmailUrl,
        sentAt: data.sentAt,
        delivered: data.delivered,
        devMode: data.devMode,
        devOtp: data.devOtp,
        expiresInSeconds: data.expiresInSeconds,
      })
      toast.success(data.delivered ? 'OTP sent! Open Gmail to check your inbox.' : 'OTP ready — use the code shown below.')
      setStep('reset')
      setResendIn(60)
    } catch (err) {
      toast.error(getUserErrorMessage(err, 'auth'))
    } finally {
      setLoading(false)
    }
  }

  const handleReset = async (e) => {
    e.preventDefault()

    const passwordError = validatePasswordClient(password)
    if (passwordError) {
      toast.error(passwordError)
      return
    }
    if (password !== confirmPassword) {
      toast.error('Passwords do not match')
      return
    }
    if (!/^\d{6}$/.test(otp.trim())) {
      toast.error('Enter the 6-digit OTP from your email')
      return
    }

    setLoading(true)
    try {
      const { data } = await api.post('/auth/forgot-password/reset', {
        email: email.trim(),
        otp: otp.trim(),
        newPassword: password,
      })
      toast.success(data.message || 'Password reset!')
      navigate('/auth')
    } catch (err) {
      toast.error(getUserErrorMessage(err, 'auth'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen gradient-bg-hero mesh-bg flex items-center justify-center p-6">
      <div className="w-full max-w-md">
        <Link to="/auth" className="mb-6 inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-emerald-600 transition-colors">
          <ArrowLeft size={14} /> Back to sign in
        </Link>

        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-6 text-center">
            <div className="flex justify-center mb-4">
              <VeloraLogo size="lg" />
            </div>
            <h1 className="font-display text-2xl font-bold text-gray-900">Forgot Password</h1>
            <p className="mt-2 text-sm text-gray-500">
              {step === 'email'
                ? 'We will send a 6-digit OTP to your Gmail.'
                : 'Enter the OTP from your email and choose a new password.'}
            </p>
          </div>

          {step === 'email' ? (
            <div className="space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-gray-700">Email</span>
                <div className="relative">
                  <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input type="email" value={email} onChange={e => setEmail(e.target.value)}
                    placeholder="you@gmail.com" required className="input-field pl-10" />
                </div>
              </label>
              <button type="button" onClick={sendOtp} disabled={loading}
                className="btn-primary w-full justify-center py-3.5 disabled:opacity-60">
                {loading ? <><Loader2 size={16} className="animate-spin" /> Sending OTP...</> : 'Send OTP to Email'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleReset} className="space-y-4">
              <OtpSentBanner
                email={email.trim()}
                otpMeta={otpMeta}
                expiresInSeconds={otpMeta?.expiresInSeconds || 600}
              />

              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-gray-700">6-digit OTP</span>
                <input type="text" inputMode="numeric" maxLength={6} value={otp}
                  onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456" required className="input-field text-center text-lg tracking-[0.4em]" />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-gray-700">New Password</span>
                <div className="relative">
                  <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input type={showPass ? 'text' : 'password'} value={password}
                    onChange={e => setPassword(e.target.value)} minLength={8} required
                    placeholder="••••••••" className="input-field pl-10 pr-12" />
                  <button type="button" onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-gray-700">Confirm Password</span>
                <input type={showPass ? 'text' : 'password'} value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)} minLength={8} required
                  placeholder="••••••••" className="input-field" />
              </label>

              <button type="submit" disabled={loading}
                className="btn-primary w-full justify-center py-3.5 disabled:opacity-60">
                {loading ? <><Loader2 size={16} className="animate-spin" /> Resetting...</> : 'Reset Password'}
              </button>

              <button type="button" disabled={loading || resendIn > 0} onClick={sendOtp}
                className="w-full text-sm font-semibold text-emerald-600 disabled:text-gray-400">
                {resendIn > 0 ? `Resend OTP in ${resendIn}s` : 'Resend OTP'}
              </button>
            </form>
          )}

          <p className="mt-6 text-center text-xs text-gray-400">
            Velora secure verification · OTP expires in 10 minutes
          </p>
        </motion.div>
      </div>
    </div>
  )
}
