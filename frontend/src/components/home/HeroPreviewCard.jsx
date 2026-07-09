import { motion } from 'framer-motion'
import { LOGO_PATH } from '../../config/brand.js'
import {
  FileText, FileSpreadsheet, Sparkles, PenLine, Merge, RefreshCw,
} from 'lucide-react'

const files = [
  { name: 'Resume.pdf', icon: FileText, status: 'Ready' },
  { name: 'Report.xlsx', icon: FileSpreadsheet, status: 'Ready' },
]

const tools = [
  { label: 'Sign', icon: PenLine },
  { label: 'Merge', icon: Merge },
  { label: 'Convert', icon: RefreshCw },
]

export default function HeroPreviewCard({ variant = 'default' }) {
  const fill = variant === 'fill'

  return (
    <div className={`hero-studio-shell${fill ? ' hero-studio-shell--fill' : ''}`}>
      <div className="hero-studio-glow" />

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="hero-studio-card"
      >
        <div className="hero-studio-chrome">
          <div className="flex items-center gap-1.5">
            <span className="hero-studio-dot bg-rose-400" />
            <span className="hero-studio-dot bg-amber-400" />
            <span className="hero-studio-dot bg-emerald-400" />
          </div>
          <div className="hero-studio-chrome-title">
            <img src={LOGO_PATH} alt="" className="h-4 w-4 shrink-0 rounded-full object-cover" />
            <span className="truncate text-[11px] font-semibold text-gray-600">Velora Studio</span>
          </div>
          <span className="hero-studio-live">Live</span>
        </div>

        <div className="hero-studio-body">
          <div className="hero-studio-doc">
            <div className="space-y-2">
              <div className="h-1.5 w-[85%] rounded-full bg-gray-100" />
              <div className="h-1.5 w-full rounded-full bg-gray-100" />
              <div className="h-1.5 w-[65%] rounded-full bg-gray-100" />
              <div className="rounded-lg border border-dashed border-emerald-300/70 bg-emerald-50/40 px-2.5 py-1.5">
                <p className="text-[10px] font-semibold text-emerald-700">Signature ready</p>
              </div>
            </div>
          </div>

          <div className="mt-3 space-y-1.5">
            {files.map((file, index) => {
              const Icon = file.icon
              return (
                <motion.div
                  key={file.name}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.1 + index * 0.06 }}
                  className="hero-studio-file"
                >
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                    <Icon size={13} strokeWidth={2.2} />
                  </div>
                  <span className="min-w-0 flex-1 truncate text-xs font-medium text-gray-800">{file.name}</span>
                  <span className="shrink-0 text-[10px] font-bold text-emerald-600">{file.status}</span>
                </motion.div>
              )
            })}
          </div>

          <div className="hero-studio-ai mt-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="flex items-center gap-1.5 font-semibold text-gray-600">
                <Sparkles size={11} className="text-emerald-500" />
                AI · 87%
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-emerald-100/80">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: '87%' }}
                transition={{ delay: 0.35, duration: 0.8 }}
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"
              />
            </div>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            {tools.map(({ label, icon: Icon }) => (
              <div key={label} className="hero-studio-tool">
                <Icon size={12} strokeWidth={2.2} />
                {label}
              </div>
            ))}
          </div>
        </div>
      </motion.div>
    </div>
  )
}
