import { lazy, Suspense, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { FileText, Bot, RefreshCw, Sparkles } from 'lucide-react'
import VeloraLogo from '../brand/VeloraLogo.jsx'

const AuthScene3D = lazy(() => import('./AuthScene3D.jsx'))

const highlights = [
  { icon: FileText, text: 'Edit PDFs directly in your browser' },
  { icon: Sparkles, text: 'AI-generated resumes in minutes' },
  { icon: Bot, text: 'Chat with any document using Velora AI' },
  { icon: RefreshCw, text: 'Convert 20+ file formats instantly' },
]

const stats = [
  { value: '2M+', label: 'Docs processed' },
  { value: '150K+', label: 'Active users' },
]

export default function AuthShowcase() {
  const [show3D, setShow3D] = useState(false)

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    setShow3D(!prefersReduced)
  }, [])

  return (
    <div className="auth-panel">
      <div className="auth-panel-bg" />
      <div className="auth-panel-grid" aria-hidden />

      {show3D && (
        <Suspense fallback={<div className="auth-panel-3d-fallback" />}>
          <AuthScene3D />
        </Suspense>
      )}

      <div className="auth-panel-content">
        <Link to="/" className="relative z-10 shrink-0">
          <VeloraLogo size="lg" variant="light" />
        </Link>

        <div className="relative z-10 flex flex-1 flex-col justify-center py-10 max-w-lg">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-5"
          >
            <span className="auth-panel-badge">
              <Sparkles size={12} />
              AI document workspace
            </span>

            <h2 className="font-display text-4xl xl:text-[2.75rem] font-bold text-white leading-[1.12]">
              The Future of
              <br />
              <span className="text-emerald-200">Document Work</span>
            </h2>

            <p className="text-emerald-100/80 text-lg leading-relaxed max-w-md">
              AI-powered tools to edit, convert, and create documents 10x faster.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15, duration: 0.5 }}
            className="mt-8 grid grid-cols-2 gap-3 max-w-sm"
          >
            {stats.map(stat => (
              <div key={stat.label} className="auth-stat-card">
                <p className="font-display text-2xl font-bold text-white">{stat.value}</p>
                <p className="text-xs text-emerald-100/60 mt-0.5">{stat.label}</p>
              </div>
            ))}
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25, duration: 0.5 }}
            className="mt-8 space-y-3"
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-200/80">
              What you can do
            </p>
            <ul className="space-y-2.5">
              {highlights.map((item, i) => {
                const Icon = item.icon
                return (
                  <motion.li
                    key={item.text}
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.3 + i * 0.07 }}
                    className="auth-feature-chip"
                  >
                    <span className="auth-feature-icon">
                      <Icon size={15} strokeWidth={2.2} />
                    </span>
                    <span>{item.text}</span>
                  </motion.li>
                )
              })}
            </ul>
          </motion.div>
        </div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="relative z-10 text-sm text-emerald-100/50 max-w-md"
        >
          Sign in to save your work, track activity, and unlock your personal workspace.
        </motion.p>
      </div>
    </div>
  )
}
