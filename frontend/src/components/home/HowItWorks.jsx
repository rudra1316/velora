import { motion } from 'framer-motion'
import { Upload, Wand2, Download } from 'lucide-react'

const steps = [
  {
    icon: Upload,
    step: '01',
    title: 'Upload or Create',
    desc: 'Drop your PDF, Word file, or start a blank resume in seconds.',
    color: 'from-emerald-400 to-green-500',
  },
  {
    icon: Wand2,
    step: '02',
    title: 'Enhance with AI',
    desc: 'Summarize, edit, convert, or generate content with Velora AI.',
    color: 'from-teal-400 to-emerald-500',
  },
  {
    icon: Download,
    step: '03',
    title: 'Download & Share',
    desc: 'Export polished documents instantly — ready for work or applications.',
    color: 'from-green-500 to-teal-600',
  },
]

export default function HowItWorks() {
  return (
    <section className="py-24 relative overflow-hidden bg-white">
      <div className="absolute inset-0 mesh-bg opacity-40" />
      <div className="relative max-w-7xl mx-auto px-6">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-16"
        >
          <span className="section-badge mb-4 inline-flex">How it works</span>
          <h2 className="font-display text-4xl lg:text-5xl font-bold text-gray-900 mt-4">
            Three steps to <span className="gradient-text">smarter documents</span>
          </h2>
        </motion.div>

        <div className="grid md:grid-cols-3 gap-8 relative">
          <div className="hidden md:block absolute top-16 left-[16%] right-[16%] h-px bg-gradient-to-r from-transparent via-emerald-300 to-transparent" />

          {steps.map((step, i) => {
            const Icon = step.icon
            return (
              <motion.div
                key={step.step}
                initial={{ opacity: 0, y: 40, rotateX: 15 }}
                whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.15, duration: 0.6 }}
                whileHover={{ y: -8, scale: 1.02 }}
                className="relative group"
                style={{ perspective: 1000 }}
              >
                <div className="card p-8 h-full border-emerald-100/80 group-hover:border-emerald-200 group-hover:shadow-glow-sm transition-all duration-500">
                  <div className="flex items-center justify-between mb-6">
                    <div className={`w-14 h-14 rounded-2xl flex items-center justify-center bg-gradient-to-br ${step.color} shadow-lg shadow-emerald-500/20 group-hover:scale-110 transition-transform duration-300`}>
                      <Icon size={24} className="text-white" />
                    </div>
                    <span className="font-display text-4xl font-bold text-emerald-100 group-hover:text-emerald-200 transition-colors">
                      {step.step}
                    </span>
                  </div>
                  <h3 className="font-bold text-xl text-gray-900 mb-3">{step.title}</h3>
                  <p className="text-gray-500 text-sm leading-relaxed">{step.desc}</p>
                </div>
              </motion.div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
