import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { ExternalLink, Mail, Clock } from 'lucide-react'
import { isSafeExternalUrl } from '../../utils/safeUrl.js'
import { isDevMode } from '../../utils/passwordPolicy.js'

function formatSentAt(iso) {
  if (!iso) return 'Just now'
  const diff = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000))
  if (diff < 5) return 'Just now'
  if (diff < 60) return `${diff}s ago`
  return `${Math.floor(diff / 60)}m ago`
}

export default function OtpSentBanner({ email, otpMeta, expiresInSeconds = 600 }) {
  const [sentLabel, setSentLabel] = useState('Just now')
  const [expiresIn, setExpiresIn] = useState(expiresInSeconds)

  useEffect(() => {
    if (!otpMeta?.sentAt) return undefined
    setSentLabel(formatSentAt(otpMeta.sentAt))
    const tick = setInterval(() => setSentLabel(formatSentAt(otpMeta.sentAt)), 1000)
    return () => clearInterval(tick)
  }, [otpMeta?.sentAt])

  useEffect(() => {
    if (!otpMeta?.sentAt) return undefined
    const updateExpiry = () => {
      const elapsed = Math.floor((Date.now() - new Date(otpMeta.sentAt).getTime()) / 1000)
      setExpiresIn(Math.max(0, expiresInSeconds - elapsed))
    }
    updateExpiry()
    const tick = setInterval(updateExpiry, 1000)
    return () => clearInterval(tick)
  }, [otpMeta?.sentAt, expiresInSeconds])

  const gmailUrl = isSafeExternalUrl(otpMeta?.gmailUrl)
    ? otpMeta.gmailUrl
    : 'https://mail.google.com/mail/u/0/#inbox'
  const minutes = Math.floor(expiresIn / 60)
  const seconds = expiresIn % 60

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm space-y-4"
    >
      <div className="text-center space-y-1">
        <p className="text-sm font-semibold text-gray-900">
          {otpMeta?.delivered ? 'Verification code sent to your inbox' : 'Verification code ready'}
        </p>
        <p className="text-sm text-gray-600 truncate">{email}</p>
        <p className="text-xs text-gray-500">
          Check your inbox for an email from Velora. If you do not see it, check Spam and mark it as Not spam.
        </p>
        <p className="text-xs text-gray-500 flex items-center justify-center gap-1">
          <Clock size={12} />
          Sent {sentLabel} · Expires in {minutes}:{String(seconds).padStart(2, '0')}
        </p>
      </div>

      <a
        href={gmailUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center justify-center gap-2 w-full rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-700 transition-all"
      >
        <Mail size={16} />
        Open Inbox
        <ExternalLink size={14} className="opacity-80" />
      </a>

      {isDevMode && otpMeta?.devMode && otpMeta?.devOtp && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-center">
          <p className="text-xs font-semibold text-amber-800 mb-1">Dev code (SMTP not configured)</p>
          <p className="font-mono text-2xl font-bold tracking-[0.35em] text-amber-900">{otpMeta.devOtp}</p>
        </div>
      )}
    </motion.div>
  )
}
