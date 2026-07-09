import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import {
  FileStack, Edit3, RefreshCw, User2, Bot, Shield,
  Zap, Globe, Star, ArrowRight, CheckCircle2, Sparkles,
  GitMerge, Scissors, Archive, Stamp, RotateCw, Hash,
  FileImage, FileType2, PenLine, SlidersHorizontal,
  BrainCircuit, Wand2, MessageSquare, FileSearch,
  Download, Lock, Clock, Cpu, EyeOff, GitCompare,
} from 'lucide-react'

const allFeatures = [
  {
    category: 'PDF Tools',
    color: 'from-emerald-500 to-green-600',
    bg: 'bg-emerald-50',
    border: 'border-emerald-200',
    icon: FileStack,
    items: [
      { icon: GitMerge, title: 'Merge PDFs', desc: 'Combine unlimited PDF files into one document in seconds.' },
      { icon: Scissors, title: 'Split PDF', desc: 'Extract specific pages or split into individual files.' },
      { icon: Archive, title: 'Compress PDF', desc: 'Reduce file size by up to 80% without visible quality loss.' },
      { icon: Stamp, title: 'Watermark', desc: 'Add custom text or image watermarks to any PDF.' },
      { icon: PenLine, title: 'Sign PDF', desc: 'Draw, type, or upload a signature and place it on any page.' },
      { icon: Shield, title: 'Protect PDF', desc: 'Lock PDFs with a password before sharing sensitive files.' },
      { icon: Lock, title: 'Unlock PDF', desc: 'Remove password protection when you have the correct password.' },
      { icon: EyeOff, title: 'Redact PDF', desc: 'Auto-detect and permanently remove emails, phone numbers, cards, PAN, Aadhaar, and custom text.' },
      { icon: GitCompare, title: 'Compare PDF', desc: 'Compare two PDFs page by page and spot text differences instantly.' },
      { icon: RotateCw, title: 'Rotate Pages', desc: 'Fix page orientation — rotate 90°, 180°, or 270°.' },
      { icon: Hash, title: 'Page Numbers', desc: 'Add numbered footers or headers in any position.' },
    ],
  },
  {
    category: 'PDF Editor',
    color: 'from-teal-500 to-emerald-600',
    bg: 'bg-teal-50',
    border: 'border-teal-200',
    icon: Edit3,
    items: [
      { icon: Edit3, title: 'Text Editing', desc: 'Click anywhere on a PDF to add, edit, or remove text.' },
      { icon: PenLine, title: 'Drawing & Annotation', desc: 'Draw freehand annotations in any color directly on pages.' },
      { icon: SlidersHorizontal, title: 'Page Management', desc: 'Delete, reorder, and rearrange pages via visual drag-and-drop.' },
      { icon: FileImage, title: 'Image Insert', desc: 'Embed images at any position and size them precisely.' },
      { icon: Download, title: 'Export Edited PDF', desc: 'Save your edited PDF instantly with all changes embedded.' },
    ],
  },
  {
    category: 'File Converter',
    color: 'from-green-500 to-teal-600',
    bg: 'bg-green-50',
    border: 'border-green-200',
    icon: RefreshCw,
    items: [
      { icon: FileType2, title: 'Image to PDF', desc: 'Convert JPG, PNG, WebP images into perfectly formatted PDFs.' },
      { icon: FileStack, title: 'Multi-Image to PDF', desc: 'Combine multiple images into a single multi-page PDF.' },
    ],
  },
  {
    category: 'AI Resume Builder',
    color: 'from-emerald-600 to-green-700',
    bg: 'bg-emerald-50',
    border: 'border-emerald-200',
    icon: User2,
    items: [
      { icon: Wand2, title: 'AI Summary Generator', desc: 'Generate a compelling professional summary in one click.' },
      { icon: BrainCircuit, title: 'AI Skill Suggestions', desc: 'Get role-specific skill recommendations from Velora AI.' },
      { icon: CheckCircle2, title: 'ATS Optimization', desc: 'Resumes formatted to pass Applicant Tracking Systems.' },
      { icon: Download, title: 'PDF Export', desc: 'Download pixel-perfect, print-ready resumes as PDF.' },
    ],
  },
  {
    category: 'Velora AI Assistant',
    color: 'from-teal-600 to-emerald-700',
    bg: 'bg-teal-50',
    border: 'border-teal-200',
    icon: Bot,
    items: [
      { icon: MessageSquare, title: 'Document Chat', desc: 'Ask any question about your documents and get instant answers.' },
      { icon: FileSearch, title: 'PDF Summarizer', desc: 'Get a concise summary of any document in seconds.' },
      { icon: PenLine, title: 'Cover Letter Generator', desc: 'AI writes tailored cover letters from your resume context.' },
      { icon: BrainCircuit, title: 'Interview Prep', desc: 'Generate role-specific interview questions and sample answers.' },
      { icon: Wand2, title: 'AI Rewriter', desc: 'Improve tone, clarity, and style of any written content.' },
    ],
  },
  {
    category: 'Security & Privacy',
    color: 'from-green-600 to-teal-700',
    bg: 'bg-green-50',
    border: 'border-green-200',
    icon: Shield,
    items: [
      { icon: Lock, title: 'Client-Side Processing', desc: 'PDF operations run in your browser — files never leave your device.' },
      { icon: Shield, title: '256-Bit Encryption', desc: 'All data transmission is protected with enterprise-grade encryption.' },
      { icon: Clock, title: 'Auto File Deletion', desc: 'Any server-side temporary files are deleted within 1 hour.' },
      { icon: Globe, title: 'GDPR Compliant', desc: 'Fully compliant with European data protection regulations.' },
    ],
  },
]

const stats = [
  { value: '50+', label: 'AI-powered tools' },
  { value: '2M+', label: 'Documents processed' },
  { value: '0', label: 'Files stored on servers' },
  { value: '< 1s', label: 'Average processing time' },
]

export default function FeaturesPage() {
  return (
    <div className="min-h-screen bg-white pt-8 sm:pt-12">
      {/* Hero */}
      <section className="gradient-bg-hero mesh-bg py-20 text-center">
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} className="max-w-3xl mx-auto px-4 sm:px-6">
          <span className="section-badge mb-5 inline-flex"><Sparkles size={12} /> Full Platform Overview</span>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-6xl font-bold text-gray-900 mb-6 leading-tight">
            Everything You Need to<br /><span className="gradient-text">Work with Documents</span>
          </h1>
          <p className="text-lg text-gray-500 mb-8 max-w-xl mx-auto leading-relaxed">
            One platform. 50+ tools. Powered by AI. Velora brings together everything a modern professional needs to manage, edit, and create documents.
          </p>
          <Link to="/dashboard" className="btn-primary text-base px-8 py-4 rounded-2xl inline-flex">
            Try Everything Free <ArrowRight size={16} />
          </Link>
        </motion.div>
      </section>

      {/* Stats */}
      <section className="py-12 bg-white border-b border-gray-100">
        <div className="max-w-4xl mx-auto px-6 grid grid-cols-2 md:grid-cols-4 gap-8">
          {stats.map((s, i) => (
            <motion.div key={s.label} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }} transition={{ delay: i * 0.1 }} className="text-center">
              <div className="font-display text-4xl font-bold gradient-text mb-1">{s.value}</div>
              <div className="text-sm text-gray-500">{s.label}</div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Feature categories */}
      <section className="py-20 max-w-7xl mx-auto px-6">
        <div className="space-y-20">
          {allFeatures.map((category, ci) => {
            const CatIcon = category.icon
            return (
              <motion.div key={category.category}
                initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.6 }}>
                {/* Category header */}
                <div className="flex items-center gap-4 mb-8">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center bg-gradient-to-br ${category.color}`}>
                    <CatIcon size={22} className="text-white" />
                  </div>
                  <div>
                    <h2 className="font-display text-2xl font-bold text-gray-900">{category.category}</h2>
                    <p className="text-sm text-gray-400">{category.items.length} features</p>
                  </div>
                </div>

                {/* Feature items */}
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {category.items.map((item, ii) => {
                    const ItemIcon = item.icon
                    return (
                      <motion.div key={item.title}
                        initial={{ opacity: 0, scale: 0.95 }} whileInView={{ opacity: 1, scale: 1 }}
                        viewport={{ once: true }} transition={{ delay: ii * 0.05 }}
                        className={`p-5 rounded-2xl border ${category.bg} ${category.border} hover:shadow-card-hover hover:-translate-y-0.5 transition-all duration-300 group`}>
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center bg-gradient-to-br ${category.color} mb-3 group-hover:scale-110 transition-transform`}>
                          <ItemIcon size={16} className="text-white" />
                        </div>
                        <h3 className="font-bold text-sm text-gray-900 mb-1.5">{item.title}</h3>
                        <p className="text-xs text-gray-500 leading-relaxed">{item.desc}</p>
                      </motion.div>
                    )
                  })}
                </div>
              </motion.div>
            )
          })}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="py-20 relative overflow-hidden">
        <div className="absolute inset-0" style={{ background: 'linear-gradient(135deg, #052e16, #14532d)' }} />
        <div className="absolute inset-0 opacity-20"
          style={{ backgroundImage: 'radial-gradient(circle at 70% 50%, #22c55e 0%, transparent 60%)' }} />
        <div className="relative max-w-2xl mx-auto px-6 text-center">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
            <h2 className="font-display text-4xl font-bold text-white mb-4">
              Ready to get started?
            </h2>
            <p className="text-emerald-100/70 mb-8">Free forever. No credit card. Full access to all tools.</p>
            <Link to="/auth"
              className="inline-flex items-center gap-2 px-8 py-4 rounded-2xl font-bold text-gray-900 text-base transition-all hover:-translate-y-0.5"
              style={{ background: 'linear-gradient(135deg, #4ade80, #22c55e)', boxShadow: '0 8px 30px rgba(74,222,128,0.4)' }}>
              Start Free <ArrowRight size={16} />
            </Link>
          </motion.div>
        </div>
      </section>
    </div>
  )
}
