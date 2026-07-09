import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion'
import { useInView } from 'framer-motion'
import { useRef } from 'react'
import {
  FileStack, Edit3, RefreshCw, User2, Bot, Shield,
  Zap, ArrowRight, CheckCircle2
} from 'lucide-react'

const features = [
  {
    icon: FileStack,
    color: 'from-emerald-400 to-green-500',
    bg: 'from-emerald-50 to-green-50',
    title: 'PDF Tools Suite',
    desc: 'Merge, split, compress, rotate, watermark, add page numbers — complete PDF toolkit in one place.',
    points: ['Drag & drop interface', 'Batch processing', 'Real-time preview'],
  },
  {
    icon: Edit3,
    color: 'from-teal-400 to-emerald-500',
    bg: 'from-teal-50 to-emerald-50',
    title: 'PDF Editor',
    desc: 'Edit text, images, annotations and pages directly inside your browser with zero installs.',
    points: ['Text editing', 'Image insertion', 'Annotation tools'],
  },
  {
    icon: RefreshCw,
    color: 'from-green-400 to-teal-500',
    bg: 'from-green-50 to-teal-50',
    title: 'File Converter',
    desc: 'Convert Word, Excel, PPT to PDF and back. Support for 20+ file formats instantly.',
    points: ['Word to PDF', 'PDF to JPG', 'Image to PDF'],
  },
  {
    icon: User2,
    color: 'from-emerald-500 to-green-600',
    bg: 'from-emerald-50 to-green-50',
    title: 'AI Resume Builder',
    desc: 'Generate ATS-friendly, professional resumes with Velora AI in minutes. Download as PDF.',
    points: ['AI content generation', 'ATS optimized', '10+ templates'],
  },
  {
    icon: Bot,
    color: 'from-teal-500 to-emerald-600',
    bg: 'from-teal-50 to-emerald-50',
    title: 'Velora AI Assistant',
    desc: 'Chat with your documents, summarize PDFs, generate cover letters, and get smart suggestions.',
    points: ['PDF summarizer', 'Cover letter gen', 'Smart Q&A'],
  },
  {
    icon: Shield,
    color: 'from-green-500 to-teal-600',
    bg: 'from-green-50 to-teal-50',
    title: 'Secure & Private',
    desc: 'All files are encrypted, processed locally when possible, and auto-deleted after 1 hour.',
    points: ['256-bit encryption', 'Auto file deletion', 'GDPR compliant'],
  },
]

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.1 } },
}
const item = {
  hidden: { opacity: 0, y: 30, rotateX: 8 },
  show: { opacity: 1, y: 0, rotateX: 0, transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] } },
}

function FeatureCard({ feature: f }) {
  const ref = useRef(null)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const rotateX = useSpring(useTransform(y, [-0.5, 0.5], [8, -8]), { stiffness: 200, damping: 25 })
  const rotateY = useSpring(useTransform(x, [-0.5, 0.5], [-8, 8]), { stiffness: 200, damping: 25 })
  const Icon = f.icon

  return (
    <motion.div
      ref={ref}
      variants={item}
      onMouseMove={(e) => {
        const rect = ref.current.getBoundingClientRect()
        x.set((e.clientX - rect.left) / rect.width - 0.5)
        y.set((e.clientY - rect.top) / rect.height - 0.5)
      }}
      onMouseLeave={() => { x.set(0); y.set(0) }}
      style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
      className="card p-7 group cursor-pointer hover:border-emerald-200 relative overflow-hidden"
    >
      <motion.div
        className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
        style={{
          background: 'radial-gradient(circle at var(--mouse-x, 50%) var(--mouse-y, 50%), rgba(34,197,94,0.08), transparent 60%)',
        }}
      />
      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-5 bg-gradient-to-br ${f.bg} transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3`}>
        <motion.div
          whileHover={{ rotate: [0, -8, 8, 0] }}
          transition={{ duration: 0.5 }}
          className={`w-10 h-10 rounded-xl flex items-center justify-center bg-gradient-to-br ${f.color}`}
        >
          <Icon size={18} className="text-white" />
        </motion.div>
      </div>
      <h3 className="font-bold text-lg text-gray-900 mb-2 group-hover:text-emerald-700 transition-colors">{f.title}</h3>
      <p className="text-gray-500 text-sm leading-relaxed mb-4">{f.desc}</p>
      <ul className="space-y-1.5">
        {f.points.map(p => (
          <li key={p} className="flex items-center gap-2 text-xs text-gray-600">
            <CheckCircle2 size={13} className="text-emerald-500 shrink-0" />
            {p}
          </li>
        ))}
      </ul>
      <div className="mt-5 flex items-center gap-1 text-emerald-600 text-sm font-semibold opacity-0 group-hover:opacity-100 transition-opacity">
        Explore <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
      </div>
    </motion.div>
  )
}

export default function FeaturesGrid() {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-100px' })

  return (
    <section className="py-28 bg-white relative overflow-hidden">
      <div className="absolute inset-0 mesh-bg opacity-60" />
      <div className="relative max-w-7xl mx-auto px-6">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-16"
        >
          <span className="section-badge mb-4 inline-flex">
            <Zap size={12} /> Everything You Need
          </span>
          <h2 className="font-display text-4xl lg:text-5xl font-bold text-gray-900 mt-4 mb-5">
            One Platform. <span className="gradient-text">Infinite Power.</span>
          </h2>
          <p className="text-lg text-gray-500 max-w-2xl mx-auto">
            From simple PDF merges to AI-powered document intelligence — Velora has every tool you need to work smarter.
          </p>
        </motion.div>

        {/* Grid */}
        <motion.div ref={ref} variants={container} initial="hidden" animate={inView ? 'show' : 'hidden'}
          className="grid md:grid-cols-2 lg:grid-cols-3 gap-6" style={{ perspective: 1200 }}>
          {features.map((f) => (
            <FeatureCard key={f.title} feature={f} />
          ))}
        </motion.div>
      </div>
    </section>
  )
}
