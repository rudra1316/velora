import { motion, AnimatePresence } from 'framer-motion'
import { X, Loader2, CheckCircle2, AlertCircle, Info } from 'lucide-react'
import { useEffect } from 'react'

// ── Modal ─────────────────────────────────────────────────
export function Modal({ open, onClose, title, children, size = 'md' }) {
  useEffect(() => {
    if (open) document.body.style.overflow = 'hidden'
    else document.body.style.overflow = ''
    return () => { document.body.style.overflow = '' }
  }, [open])

  const sizes = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(4px)' }}
          onClick={e => { if (e.target === e.currentTarget) onClose() }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 20 }}
            transition={{ type: 'spring', stiffness: 300, damping: 25 }}
            className={`${sizes[size]} w-full bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden`}
          >
            {title && (
              <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
                <h3 className="font-bold text-gray-900">{title}</h3>
                <button onClick={onClose} className="modal-close-btn">
                  <X size={18} strokeWidth={3} />
                </button>
              </div>
            )}
            <div className="p-6">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

// ── Skeleton loaders ──────────────────────────────────────
export function SkeletonLine({ width = '100%', height = '14px', className = '' }) {
  return (
    <div className={`skeleton rounded-lg ${className}`}
      style={{ width, height }} />
  )
}

export function SkeletonCard({ className = '' }) {
  return (
    <div className={`card p-6 space-y-3 ${className}`}>
      <SkeletonLine width="40%" height="20px" />
      <SkeletonLine width="100%" height="12px" />
      <SkeletonLine width="75%" height="12px" />
    </div>
  )
}

export function PageSkeleton() {
  return (
    <div className="space-y-6 page-enter">
      <div className="grid grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="card p-5 space-y-3">
            <SkeletonLine width="35%" height="14px" />
            <SkeletonLine width="55%" height="28px" />
            <SkeletonLine width="70%" height="12px" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-4">
        {[...Array(6)].map((_, i) => <SkeletonCard key={i} />)}
      </div>
    </div>
  )
}

// ── Alert / Toast-style inline alerts ────────────────────
export function Alert({ type = 'info', title, message, className = '' }) {
  const styles = {
    success: { bg: 'bg-emerald-50', border: 'border-emerald-200', icon: CheckCircle2, iconColor: 'text-emerald-500', titleColor: 'text-emerald-800' },
    error: { bg: 'bg-red-50', border: 'border-red-200', icon: AlertCircle, iconColor: 'text-red-500', titleColor: 'text-red-800' },
    info: { bg: 'bg-blue-50', border: 'border-blue-200', icon: Info, iconColor: 'text-blue-500', titleColor: 'text-blue-800' },
    warning: { bg: 'bg-amber-50', border: 'border-amber-200', icon: AlertCircle, iconColor: 'text-amber-500', titleColor: 'text-amber-800' },
  }
  const s = styles[type]
  const Icon = s.icon

  return (
    <div className={`flex items-start gap-3 p-4 rounded-xl border ${s.bg} ${s.border} ${className}`}>
      <Icon size={16} className={`${s.iconColor} shrink-0 mt-0.5`} />
      <div>
        {title && <p className={`font-semibold text-sm ${s.titleColor}`}>{title}</p>}
        {message && <p className="text-sm text-gray-600 mt-0.5 leading-relaxed">{message}</p>}
      </div>
    </div>
  )
}

// ── Spinner ───────────────────────────────────────────────
export function Spinner({ size = 20, className = '' }) {
  return <Loader2 size={size} className={`animate-spin text-emerald-500 ${className}`} />
}

// ── Badge ─────────────────────────────────────────────────
export function Badge({ children, color = 'emerald', size = 'sm' }) {
  const colors = {
    emerald: 'text-emerald-700 bg-emerald-100 border-emerald-200',
    gray: 'text-gray-600 bg-gray-100 border-gray-200',
    blue: 'text-blue-700 bg-blue-100 border-blue-200',
    red: 'text-red-700 bg-red-100 border-red-200',
    amber: 'text-amber-700 bg-amber-100 border-amber-200',
  }
  const sizes = { xs: 'text-xs px-2 py-0.5', sm: 'text-xs px-2.5 py-1', md: 'text-sm px-3 py-1.5' }
  return (
    <span className={`inline-flex items-center rounded-full font-semibold border ${colors[color]} ${sizes[size]}`}>
      {children}
    </span>
  )
}

// ── Empty State ───────────────────────────────────────────
export function EmptyState({ icon: Icon, title, desc, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-8 text-center">
      <div className="w-16 h-16 rounded-2xl bg-emerald-50 flex items-center justify-center mb-4 border border-emerald-100">
        <Icon size={28} className="text-emerald-400" />
      </div>
      <h3 className="font-bold text-gray-800 mb-2">{title}</h3>
      <p className="text-sm text-gray-500 max-w-xs leading-relaxed mb-6">{desc}</p>
      {action}
    </div>
  )
}

// ── Tooltip ───────────────────────────────────────────────
export function Tooltip({ children, text }) {
  return (
    <div className="relative group inline-flex">
      {children}
      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2.5 py-1.5 text-xs font-medium text-white bg-gray-900 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50 shadow-lg">
        {text}
        <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-900" />
      </div>
    </div>
  )
}
