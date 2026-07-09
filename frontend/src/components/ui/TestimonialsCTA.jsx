import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { Star, ArrowRight, Zap, Quote } from 'lucide-react'
import { LOGO_PATH } from '../../config/brand.js'

const testimonials = [
  {
    name: 'Priya Sharma',
    role: 'Product Designer',
    company: 'Figma',
    text: 'Velora completely changed how I handle client documents. The AI resume builder saved me 3 hours last week alone.',
    stars: 5,
    avatar: 'PS',
    color: 'from-emerald-400 to-teal-500',
  },
  {
    name: 'Arjun Mehta',
    role: 'Software Engineer',
    company: 'Razorpay',
    text: 'The PDF editor is insanely smooth. The document chat feature is a game-changer for research.',
    stars: 5,
    avatar: 'AM',
    color: 'from-green-400 to-emerald-500',
  },
  {
    name: 'Sarah Chen',
    role: 'HR Manager',
    company: 'Notion',
    text: 'We onboard 20 people a month. Velora makes generating, editing, and sending offer letters a breeze.',
    stars: 5,
    avatar: 'SC',
    color: 'from-teal-400 to-green-500',
  },
]

export default function TestimonialsCTA() {
  return (
    <>
      {/* Testimonials */}
      <section className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-6">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
            className="text-center mb-14">
            <span className="section-badge mb-4 inline-flex"><Star size={12} className="fill-emerald-500 text-emerald-500" /> Loved by thousands</span>
            <h2 className="font-display text-4xl font-bold text-gray-900 mt-4">
              What Our Users <span className="gradient-text">Say</span>
            </h2>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-6">
            {testimonials.map((t, i) => (
              <motion.div key={t.name}
                initial={{ opacity: 0, y: 30, rotateY: i === 1 ? 0 : i === 0 ? -6 : 6 }}
                whileInView={{ opacity: 1, y: 0, rotateY: 0 }}
                whileHover={{ y: -8, scale: 1.02 }}
                viewport={{ once: true }} transition={{ delay: i * 0.15 }}
                className="card p-7 relative group overflow-hidden"
                style={{ transformStyle: 'preserve-3d' }}
              >
                <div className="absolute inset-0 bg-gradient-to-br from-emerald-50/0 to-emerald-50/0 group-hover:from-emerald-50/80 group-hover:to-transparent transition-all duration-500 pointer-events-none" />
                <Quote size={28} className="text-emerald-100 absolute top-6 right-6" />
                <div className="flex gap-0.5 mb-4">
                  {[...Array(t.stars)].map((_, j) => (
                    <Star key={j} size={14} className="fill-emerald-400 text-emerald-400" />
                  ))}
                </div>
                <p className="text-gray-600 text-sm leading-relaxed mb-6">"{t.text}"</p>
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-bold bg-gradient-to-br ${t.color}`}>
                    {t.avatar}
                  </div>
                  <div>
                    <p className="font-semibold text-sm text-gray-900">{t.name}</p>
                    <p className="text-xs text-gray-500">{t.role} · {t.company}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 relative overflow-hidden">
        <div className="absolute inset-0" style={{ background: 'linear-gradient(135deg, #052e16, #14532d, #166534)' }} />
        <motion.div
          className="absolute inset-0 opacity-20"
          style={{ backgroundImage: 'radial-gradient(circle at 20% 50%, #22c55e 0%, transparent 50%), radial-gradient(circle at 80% 50%, #4ade80 0%, transparent 50%)' }}
          animate={{ opacity: [0.15, 0.25, 0.15] }}
          transition={{ duration: 6, repeat: Infinity }}
        />
        {/* Floating orbs */}
        <motion.div className="absolute top-10 left-10 w-32 h-32 rounded-full bg-emerald-400/10 blur-2xl"
          animate={{ y: [0, 20, 0], x: [0, 10, 0] }} transition={{ duration: 7, repeat: Infinity }} />
        <motion.div className="absolute bottom-10 right-10 w-40 h-40 rounded-full bg-teal-400/10 blur-2xl"
          animate={{ y: [0, -25, 0] }} transition={{ duration: 9, repeat: Infinity }} />
        <div className="relative max-w-4xl mx-auto px-6 text-center">
          <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
            <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-semibold text-emerald-300 bg-emerald-900/40 border border-emerald-700/50 mb-6">
              <Zap size={12} /> Get Started Today — It's Free
            </span>
            <h2 className="font-display text-5xl lg:text-6xl font-bold text-white mb-6 leading-tight">
              Your Documents.<br />
              <span style={{ color: '#86efac' }}>Supercharged by AI.</span>
            </h2>
            <p className="text-lg text-emerald-100/80 mb-10 max-w-xl mx-auto">
              Join 150,000+ professionals already using Velora to work smarter. No credit card required.
            </p>
            <div className="flex flex-wrap gap-4 justify-center">
              <Link to="/dashboard" className="inline-flex items-center gap-2 px-8 py-4 rounded-2xl font-bold text-gray-900 text-base transition-all duration-300 hover:-translate-y-0.5"
                style={{ background: 'linear-gradient(135deg, #4ade80, #22c55e)', boxShadow: '0 8px 30px rgba(74,222,128,0.4)' }}>
                Start Free <ArrowRight size={16} />
              </Link>
              <Link to="/features" className="inline-flex items-center gap-2 px-8 py-4 rounded-2xl font-semibold text-emerald-300 border border-emerald-700/50 hover:border-emerald-500 bg-emerald-900/20 transition-all text-base">
                See all Features
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-100 py-12">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid md:grid-cols-4 gap-8 mb-10">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <img src={LOGO_PATH} alt="Velora" className="h-9 w-9 rounded-full object-cover shadow-sm ring-1 ring-black/5" />
                <span className="font-display font-bold text-gray-900">Vel<span className="gradient-text">ora</span></span>
              </div>
              <p className="text-sm text-gray-500 leading-relaxed">The intelligent document studio for modern professionals.</p>
            </div>
            {[
              { title: 'Tools', links: ['PDF Editor', 'Merge PDF', 'Split PDF', 'Compress', 'Convert'] },
              { title: 'Product', links: ['Features', 'Pricing', 'Dashboard', 'AI Assistant', 'Resume Builder'] },
              { title: 'Company', links: ['About', 'Blog', 'Careers', 'Privacy', 'Terms'] },
            ].map(col => (
              <div key={col.title}>
                <h4 className="font-semibold text-gray-800 mb-3 text-sm">{col.title}</h4>
                <ul className="space-y-2">
                  {col.links.map(l => (
                    <li key={l}><a href="#" className="text-sm text-gray-500 hover:text-emerald-600 transition-colors">{l}</a></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="border-t border-gray-100 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-xs text-gray-400">© 2026 Velora. All rights reserved.</p>
            <p className="text-xs text-gray-400">Made with care for smarter document work</p>
          </div>
        </div>
      </footer>
    </>
  )
}
