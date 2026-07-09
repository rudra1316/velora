import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import toast from 'react-hot-toast'
import {
  CalendarDays, Camera, CheckCircle2, Mail, RefreshCw, Save, Shield,
  User2, X, Wallet, AlertTriangle, XCircle,
} from 'lucide-react'
import api from '../services/api.js'
import { getUserErrorMessage } from '../utils/userError.js'
import { loadUserProfile } from '../services/userDataService.js'
import { setCredentials } from '../redux/slices/authSlice.js'
import { sanitizeImageUrl } from '../utils/safeUrl.js'
import {
  compressProfileImage,
  validateProfileImageDataUrl,
  validateProfileImageFile,
  PROFILE_IMAGE_SIZE_ERROR,
} from '../utils/compressProfileImage.js'

function formatDate(value) {
  if (!value) return '-'
  return new Date(value).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

function formatCurrency(amount, currency = 'INR') {
  if (currency === 'INR') return `₹${Number(amount || 0).toLocaleString('en-IN')}`
  return `${currency} ${Number(amount || 0).toFixed(2)}`
}

export default function SettingsPage() {
  const dispatch = useDispatch()
  const { user, token } = useSelector(state => state.auth)
  const [name, setName] = useState(user?.name || '')
  const [profilePicture, setProfilePicture] = useState(user?.profilePicture || '')
  const [pictureChanged, setPictureChanged] = useState(false)
  const [pictureError, setPictureError] = useState('')
  const [profileLoading, setProfileLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [cancelInfo, setCancelInfo] = useState(null)
  const [showCloseModal, setShowCloseModal] = useState(false)
  const [closingPlan, setClosingPlan] = useState(false)

  const isPlanActive = user?.isPlanActive || (
    user?.planStatus === 'active'
    && user?.plan !== 'free'
    && (!user?.planExpiresAt || new Date(user.planExpiresAt) > new Date())
  )

  const isLoggedIn = Boolean(token)

  useEffect(() => {
    if (!isLoggedIn) {
      setProfileLoading(false)
      return
    }

    let mounted = true
    setProfileLoading(true)

    loadUserProfile()
      .then(dbUser => {
        if (!mounted || !dbUser) return
        dispatch(setCredentials({ user: dbUser }))
        setName(dbUser.name || '')
        setProfilePicture(dbUser.profilePicture || '')
        setPictureChanged(false)
        setPictureError('')
      })
      .catch(() => {
        if (mounted) toast.error('Could not load your settings from the database')
      })
      .finally(() => {
        if (mounted) setProfileLoading(false)
      })

    return () => { mounted = false }
  }, [dispatch, token, isLoggedIn])

  const loadCancelInfo = async () => {
    if (!isLoggedIn) return
    try {
      const res = await api.get('/payments/plan/cancel-info')
      setCancelInfo(res.data)
    } catch (err) {
      console.error('Failed to load cancel info:', err)
    }
  }

  useEffect(() => {
    loadCancelInfo()
  }, [isLoggedIn, user?.plan, user?.planStatus, user?.planExpiresAt])

  const handlePictureChange = async event => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    const fileCheck = validateProfileImageFile(file)
    if (!fileCheck.ok) {
      setPictureError(fileCheck.message)
      toast.error(fileCheck.message)
      return
    }

    try {
      const dataUrl = await compressProfileImage(file)
      setProfilePicture(dataUrl)
      setPictureChanged(true)
      setPictureError('')
    } catch (err) {
      const message = err.message || PROFILE_IMAGE_SIZE_ERROR
      setPictureError(message)
      toast.error(message)
    }
  }

  const handleSubmit = async event => {
    event.preventDefault()

    const cleanName = name.trim()
    if (!cleanName) {
      toast.error('Name is required')
      return
    }

    if (!isLoggedIn) {
      toast.error('Please login with your account to save settings')
      return
    }

    if (pictureChanged && profilePicture) {
      const dataCheck = validateProfileImageDataUrl(profilePicture)
      if (!dataCheck.ok) {
        setPictureError(dataCheck.message)
        toast.error(dataCheck.message)
        return
      }
    }

    setSaving(true)
    setPictureError('')
    try {
      const payload = pictureChanged ? { name: cleanName, profilePicture } : { name: cleanName }
      const res = await api.put('/user/profile', payload)
      const savedUser = res.data.user
      dispatch(setCredentials({ user: savedUser }))
      setName(savedUser.name || '')
      setProfilePicture(savedUser.profilePicture || '')
      setPictureChanged(false)
      setPictureError('')
      toast.success(res.data.message || 'Settings saved to your account')
    } catch (err) {
      const message = getUserErrorMessage(err, 'settings')
      setPictureError(message)
      toast.error(message)
    } finally {
      setSaving(false)
    }
  }

  const handleClosePlan = async () => {
    if (!isLoggedIn) return
    setClosingPlan(true)
    try {
      const res = await api.post('/payments/plan/cancel')
      dispatch(setCredentials({ user: res.data.user }))
      setShowCloseModal(false)
      await loadCancelInfo()
      toast.success(res.data.message)
    } catch (err) {
      toast.error(getUserErrorMessage(err, 'settings'))
    } finally {
      setClosingPlan(false)
    }
  }

  const cancellation = cancelInfo?.cancellation
  const accountBalance = cancelInfo?.accountBalance ?? user?.accountBalance ?? 0

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 page-enter">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
        className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold text-gray-900">Settings</h2>
            <p className="mt-1 text-sm text-gray-500">Manage your Velora account details.</p>
          </div>
          <div className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold ${
            isPlanActive ? 'border-emerald-100 bg-emerald-50 text-emerald-700' : 'border-amber-100 bg-amber-50 text-amber-700'
          }`}>
            <CheckCircle2 size={16} />
            {isPlanActive ? `${user?.plan} plan active` : 'No active paid plan'}
          </div>
        </div>
      </motion.div>

      <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
        <motion.form initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          onSubmit={handleSubmit}
          className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
          <h3 className="mb-5 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-gray-500">
            <User2 size={16} className="text-emerald-600" />
            Profile
          </h3>

          <div className="space-y-4">
            <div>
              <span className="text-sm font-semibold text-gray-700">Profile picture</span>
              <p className="mt-1 text-xs text-gray-500">Maximum size: 1 MB (JPG, PNG, WebP, GIF)</p>
              {pictureError && (
                <p className="mt-2 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                  <span>{pictureError}</span>
                </p>
              )}
              <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="h-20 w-20 overflow-hidden rounded-full border border-emerald-100 bg-emerald-50">
                  {profileLoading ? (
                    <div className="flex h-full w-full items-center justify-center">
                      <RefreshCw size={22} className="animate-spin text-emerald-600" />
                    </div>
                  ) : sanitizeImageUrl(profilePicture) ? (
                    <img src={sanitizeImageUrl(profilePicture)} alt="Profile" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xl font-bold text-emerald-700">
                      {(name || user?.email || 'U')[0].toUpperCase()}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <label className="btn-secondary cursor-pointer rounded-xl px-4 py-2 text-sm">
                    <Camera size={15} />
                    Choose Photo
                    <input type="file" accept="image/*" onChange={handlePictureChange} className="hidden" />
                  </label>
                  {profilePicture && (
                    <button type="button" onClick={() => {
                      setProfilePicture('')
                      setPictureChanged(true)
                      setPictureError('')
                    }}
                      className="inline-flex items-center gap-2 rounded-xl border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50">
                      <X size={15} />
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>

            <label className="block">
              <span className="text-sm font-semibold text-gray-700">Name</span>
              <input
                value={name}
                onChange={event => setName(event.target.value)}
                className="input-field mt-2"
                placeholder="Your name"
              />
            </label>

            <label className="block">
              <span className="text-sm font-semibold text-gray-700">Email</span>
              <div className="mt-2 flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-500">
                <Mail size={16} className="shrink-0" />
                <span className="truncate">{user?.email || 'Not logged in'}</span>
              </div>
            </label>
          </div>

          <button type="submit" disabled={saving || profileLoading}
            className="btn-primary mt-6 w-full justify-center rounded-xl py-3 sm:w-auto disabled:opacity-60">
            <Save size={16} />
            {saving ? 'Saving...' : profileLoading ? 'Loading...' : 'Save Settings'}
          </button>
        </motion.form>

        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
          <h3 className="mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-gray-500">
            <Shield size={16} className="text-emerald-600" />
            Account
          </h3>
          <div className="space-y-3 text-sm">
            <div className={`rounded-xl border p-3 ${
              isPlanActive ? 'border-emerald-100 bg-emerald-50 text-emerald-800' : 'border-amber-100 bg-amber-50 text-amber-800'
            }`}>
              <p className="font-semibold">{isPlanActive ? 'Your plan is active' : 'Your paid plan is inactive'}</p>
              <p className="mt-1 text-xs opacity-80">
                {isPlanActive
                  ? 'Your plan is active. All Velora tools are free to use for everyone.'
                  : 'All Velora tools are free to use — no payment required.'}
              </p>
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="text-gray-500">Plan</span>
              <span className="font-semibold text-gray-900 capitalize">{user?.plan || 'free'}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-gray-500">Start date</span>
              <span className="font-semibold text-gray-900">{formatDate(user?.planStartedAt)}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-gray-500">Billing</span>
              <span className="font-semibold text-gray-900 capitalize">
                {user?.planBillingInterval || (user?.plan !== 'free' ? 'monthly' : '-')}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-gray-500">Close date</span>
              <span className="font-semibold text-gray-900">{formatDate(user?.planExpiresAt)}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-gray-500">Account balance</span>
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                <Wallet size={14} />
                {formatCurrency(accountBalance)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-gray-500">Joined</span>
              <span className="font-semibold text-gray-900">
                {user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : '-'}
              </span>
            </div>

            {isPlanActive && cancellation?.canCancel && (
              <div className={`rounded-xl border p-3 text-xs ${
                cancellation.refundEligible
                  ? 'border-blue-100 bg-blue-50 text-blue-800'
                  : 'border-gray-200 bg-gray-50 text-gray-600'
              }`}>
                {cancellation.refundEligible ? (
                  <>
                    <p className="font-semibold">7-day refund available</p>
                    <p className="mt-1">
                      Close within {cancellation.refundDaysRemaining} day{cancellation.refundDaysRemaining === 1 ? '' : 's'} to get{' '}
                      {formatCurrency(cancellation.refundAmount, cancellation.refundCurrency)} back to your account.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-semibold">Refund period ended</p>
                    <p className="mt-1">Purchased {cancellation.daysSincePurchase} days ago. You can close the plan but no refund applies.</p>
                  </>
                )}
              </div>
            )}

            <div className="mt-5 space-y-2">
              <Link to="/pricing"
                className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold ${
                  isPlanActive ? 'bg-emerald-600 text-white hover:bg-emerald-700' : 'bg-gray-900 text-white hover:bg-gray-800'
                }`}>
                {isPlanActive ? <RefreshCw size={16} /> : <CalendarDays size={16} />}
                {isPlanActive ? 'Renew Plan' : 'Activate Plan'}
              </Link>

              {isPlanActive && cancellation?.canCancel && (
                <button type="button" onClick={() => setShowCloseModal(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600 hover:bg-red-100">
                  <XCircle size={16} />
                  Close Plan
                </button>
              )}
            </div>
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card p-5">
            <h3 className="font-bold text-gray-900 mb-2">Customer support</h3>
            <p className="text-sm text-gray-600 leading-relaxed">
              Need help with PDF tools, OCR, or signatures? Our support team is here for you.
            </p>
            <Link to="/dashboard/support" className="btn-primary mt-4 inline-flex text-sm">
              Open support
            </Link>
          </motion.div>
      </div>

      <AnimatePresence>
        {showCloseModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="modal-shell bg-gray-950/50 backdrop-blur-sm"
            onClick={() => !closingPlan && setShowCloseModal(false)}>
            <motion.div initial={{ scale: 0.96, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, y: 20 }}
              onClick={e => e.stopPropagation()}
              className="modal-panel sm:max-w-md p-4 sm:p-6">
              <div className="mb-4 flex items-start gap-3">
                <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  cancellation?.refundEligible ? 'bg-blue-100 text-blue-600' : 'bg-amber-100 text-amber-600'
                }`}>
                  {cancellation?.refundEligible ? <Wallet size={20} /> : <AlertTriangle size={20} />}
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-gray-900">Close your plan?</h3>
                  <p className="mt-1 text-sm text-gray-500">
                    Your {user?.plan} plan will be deactivated immediately.
                  </p>
                </div>
              </div>

              {cancellation?.refundEligible ? (
                <div className="mb-5 rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-800">
                  <p className="font-semibold">Payment will be returned to your account</p>
                  <p className="mt-1">
                    You bought this plan {cancellation.daysSincePurchase} day{cancellation.daysSincePurchase === 1 ? '' : 's'} ago
                    (within the 7-day window).
                  </p>
                  <p className="mt-2 text-base font-bold">
                    Refund: {formatCurrency(cancellation.refundAmount, cancellation.refundCurrency)}
                  </p>
                  <p className="mt-1 text-xs opacity-80">
                    This amount will be added to your Velora account balance.
                  </p>
                </div>
              ) : (
                <div className="mb-5 rounded-xl border border-amber-100 bg-amber-50 p-4 text-sm text-amber-800">
                  <p className="font-semibold">No refund available</p>
                  <p className="mt-1">
                    {cancellation?.daysSincePurchase != null
                      ? `Your plan was purchased ${cancellation.daysSincePurchase} days ago, which is more than 7 days.`
                      : 'The 7-day refund window has passed for this plan.'}
                  </p>
                  <p className="mt-1 text-xs opacity-80">The plan will close without returning payment to your account.</p>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3">
                <button type="button" disabled={closingPlan} onClick={() => setShowCloseModal(false)}
                  className="flex-1 rounded-xl border border-gray-200 px-4 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-60">
                  Keep Plan
                </button>
                <button type="button" disabled={closingPlan} onClick={handleClosePlan}
                  className="flex-1 rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60">
                  {closingPlan ? 'Closing...' : cancellation?.refundEligible ? 'Close & Refund' : 'Close Plan'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
