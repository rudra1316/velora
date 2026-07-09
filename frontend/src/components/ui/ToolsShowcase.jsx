import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import {
  GitMerge, Scissors, Archive, Stamp, PenLine,
  RotateCw, Hash, FileImage, FileType2,
  SlidersHorizontal, MoveVertical, Trash2, ArrowRight
} from 'lucide-react'

const pdfTools = [
  { icon: GitMerge, label: 'Merge PDF', color: '#22c55e', href: '/tools/pdf?tool=merge' },
  { icon: Scissors, label: 'Split PDF', color: '#16a34a', href: '/tools/pdf?tool=split' },
  { icon: Archive, label: 'Compress PDF', color: '#15803d', href: '/tools/pdf?tool=compress' },
  { icon: Stamp, label: 'Watermark', color: '#166534', href: '/tools/pdf?tool=watermark' },
  { icon: PenLine, label: 'Add Signature', color: '#14532d', href: '/tools/pdf?tool=sign' },
  { icon: RotateCw, label: 'Rotate Pages', color: '#22c55e', href: '/tools/pdf?tool=rotate' },
  { icon: MoveVertical, label: 'Reorder Pages', color: '#16a34a', href: '/tools/pdf?tool=reorder' },
  { icon: Trash2, label: 'Delete Pages', color: '#15803d', href: '/tools/pdf?tool=delete' },
  { icon: Hash, label: 'Page Numbers', color: '#166534', href: '/tools/pdf?tool=pagenums' },
  { icon: FileImage, label: 'PDF to JPG', color: '#14532d', href: '/tools/convert?tool=pdf2jpg' },
  { icon: FileType2, label: 'Word to PDF', color: '#22c55e', href: '/tools/convert?tool=word2pdf' },
  { icon: SlidersHorizontal, label: 'PDF Editor', color: '#16a34a', href: '/tools/editor' },
]

export default function ToolsShowcase() {
  const featured = pdfTools.slice(0, 4)

  return (
    <section className="py-24 relative overflow-hidden" style={{ background: 'linear-gradient(180deg, #f0fdf4 0%, #ffffff 100%)' }}>
      <motion.div
        className="absolute top-20 right-0 w-96 h-96 rounded-full blur-3xl opacity-30 pointer-events-none"
        style={{ background: 'radial-gradient(circle, #86efac, transparent 70%)' }}
        animate={{ scale: [1, 1.1, 1], x: [0, -20, 0] }}
        transition={{ duration: 8, repeat: Infinity }}
      />

      <div className="max-w-7xl mx-auto px-6 relative">
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
          className="text-center mb-14">
          <span className="section-badge mb-4 inline-flex">All PDF Tools</span>
          <h2 className="font-display text-4xl font-bold text-gray-900 mt-4 mb-4">
            Every Tool, <span className="gradient-text">One Click Away</span>
          </h2>
          <p className="text-gray-500 max-w-xl mx-auto">Professional-grade PDF tools with an effortless interface. No downloads, no installs.</p>
        </motion.div>

        {/* Featured bento row */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {featured.map((tool, i) => {
            const Icon = tool.icon
            return (
              <motion.div
                key={tool.label}
                initial={{ opacity: 0, y: 24, rotateX: 10 }}
                whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
                whileHover={{ y: -6, scale: 1.02 }}
              >
                <Link to={tool.href}
                  className="block p-6 rounded-3xl bg-white border border-emerald-100 shadow-card hover:shadow-glow-md transition-all duration-300 group h-full"
                  style={{ transformStyle: 'preserve-3d' }}
                >
                  <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 group-hover:rotate-3 transition-transform duration-300"
                    style={{ background: `${tool.color}18`, border: `1px solid ${tool.color}35` }}>
                    <Icon size={24} style={{ color: tool.color }} />
                  </div>
                  <h3 className="font-bold text-gray-900 group-hover:text-emerald-700 transition-colors">{tool.label}</h3>
                  <p className="text-xs text-gray-500 mt-1">Open tool →</p>
                </Link>
              </motion.div>
            )
          })}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {pdfTools.map((tool, i) => {
            const Icon = tool.icon
            return (
              <motion.div key={tool.label}
                initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }} transition={{ delay: i * 0.04 }}
                whileHover={{ y: -4 }}
              >
                <Link to={tool.href}
                  className="flex flex-col items-center gap-3 p-5 rounded-2xl bg-white border border-gray-100 hover:border-emerald-200 shadow-sm hover:shadow-card-hover transition-all duration-300 group cursor-pointer text-center hover:-translate-y-1">
                  <div className="w-12 h-12 rounded-xl flex items-center justify-center transition-transform duration-300 group-hover:scale-110"
                    style={{ background: `${tool.color}15`, border: `1px solid ${tool.color}30` }}>
                    <Icon size={20} style={{ color: tool.color }} />
                  </div>
                  <span className="text-xs font-semibold text-gray-700 group-hover:text-emerald-700 transition-colors leading-tight">{tool.label}</span>
                </Link>
              </motion.div>
            )
          })}
        </div>

        <motion.div initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }}
          className="text-center mt-10">
          <Link to="/tools/pdf" className="btn-secondary inline-flex">
            View All Tools <ArrowRight size={15} />
          </Link>
        </motion.div>
      </div>
    </section>
  )
}
