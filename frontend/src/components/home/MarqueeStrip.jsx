import { motion } from 'framer-motion'
import {
  GitMerge, Scissors, Archive, Bot, User2, RefreshCw, PenLine, Sparkles,
} from 'lucide-react'

const items = [
  { icon: GitMerge, label: 'Merge PDF' },
  { icon: Scissors, label: 'Split PDF' },
  { icon: Archive, label: 'Compress' },
  { icon: PenLine, label: 'Sign PDF' },
  { icon: RefreshCw, label: 'Convert Files' },
  { icon: User2, label: 'Resume Builder' },
  { icon: Bot, label: 'AI Assistant' },
  { icon: Sparkles, label: 'Smart OCR' },
]

function Track({ reverse = false }) {
  const list = [...items, ...items]

  return (
    <motion.div
      className="flex shrink-0 gap-4 pr-4"
      animate={{ x: reverse ? ['-50%', '0%'] : ['0%', '-50%'] }}
      transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
    >
      {list.map((item, i) => {
        const Icon = item.icon
        return (
          <div
            key={`${item.label}-${i}`}
            className="flex items-center gap-2.5 px-5 py-3 rounded-2xl bg-white/80 border border-emerald-100 shadow-sm backdrop-blur-sm whitespace-nowrap"
          >
            <div className="w-8 h-8 rounded-xl bg-emerald-50 flex items-center justify-center">
              <Icon size={15} className="text-emerald-600" />
            </div>
            <span className="text-sm font-semibold text-gray-700">{item.label}</span>
          </div>
        )
      })}
    </motion.div>
  )
}

export default function MarqueeStrip() {
  return (
    <section className="py-8 border-y border-emerald-100/80 bg-gradient-to-r from-emerald-50/50 via-white to-teal-50/50 overflow-hidden">
      <div className="max-w-7xl mx-auto px-6 mb-4">
        <p className="text-center text-xs font-bold uppercase tracking-[0.2em] text-emerald-600/80">
          Trusted workflow tools
        </p>
      </div>
      <div className="flex overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]">
        <Track />
        <Track reverse />
      </div>
    </section>
  )
}
