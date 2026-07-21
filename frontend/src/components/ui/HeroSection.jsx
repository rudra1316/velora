import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { motion, useMotionValue, useTransform, useSpring } from 'framer-motion'
import { ArrowRight, Sparkles } from 'lucide-react'
import { startDemoSession } from '../../redux/slices/authSlice.js'
import { isLoggedInSession } from '../../utils/authSession.js'
import AnimatedGridBackground from '../home/AnimatedGridBackground.jsx'
import TiltCard from '../home/TiltCard.jsx'
import HeroPreviewCard from '../home/HeroPreviewCard.jsx'

const HeroScene3D = lazy(() => import('../home/HeroScene3D.jsx'))

const stats = [
  { value: '2M+', label: 'Docs Processed' },
  { value: '150K+', label: 'Happy Users' },
  { value: '99.9%', label: 'Uptime' },
  { value: '50+', label: 'AI Tools' },
]

function AnimatedHeadline() {
  return (
    <motion.h1
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2, duration: 0.65 }}
      className="font-display text-4xl sm:text-5xl lg:text-7xl font-bold leading-[1.15] text-gray-900"
    >
      <motion.span
        className="block"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25 }}
      >
        Transform Your
      </motion.span>

      <motion.span
        className="block mt-1 sm:mt-2"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.35 }}
      >
        <span className="relative inline-block">
          <span className="gradient-text">Documents</span>
          <motion.span
            aria-hidden
            className="absolute left-0 bottom-0 h-[3px] sm:h-1 rounded-full bg-gradient-to-r from-emerald-400 via-teal-400 to-emerald-500"
            style={{ width: '100%', transformOrigin: 'left center' }}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ delay: 0.65, duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          />
        </span>
      </motion.span>

      <motion.span
        className="block mt-1 sm:mt-2"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.45 }}
      >
        with{' '}
        <span className="gradient-text">AI</span>
      </motion.span>
    </motion.h1>
  )
}

export default function HeroSection() {
  const [show3D, setShow3D] = useState(false)
  const navigate = useNavigate()
  const dispatch = useDispatch()
  const { user, token } = useSelector(s => s.auth)
  const mouseX = useMotionValue(0)
  const mouseY = useMotionValue(0)
  const springX = useSpring(mouseX, { stiffness: 50, damping: 18 })
  const springY = useSpring(mouseY, { stiffness: 50, damping: 18 })

  const contentX = useTransform(springX, [-500, 500], [-12, 12])
  const contentY = useTransform(springY, [-300, 300], [-8, 8])
  const visualX = useTransform(springX, [-500, 500], [20, -20])
  const visualY = useTransform(springY, [-300, 300], [14, -14])
  const visualRotateY = useTransform(springX, [-500, 500], [8, -8])
  const visualRotateX = useTransform(springY, [-300, 300], [-6, 6])
  const auroraX = useTransform(springX, [-500, 500], [-30, 30])
  const auroraY = useTransform(springY, [-300, 300], [-20, 20])
  const ringRotate = useTransform(springX, [-500, 500], [-15, 15])

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    setShow3D(!prefersReduced)
  }, [])

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    mouseX.set(e.clientX - rect.left - rect.width / 2)
    mouseY.set(e.clientY - rect.top - rect.height / 2)
  }

  const handleMouseLeave = () => {
    mouseX.set(0)
    mouseY.set(0)
  }

  const handleStartFree = () => {
    if (!isLoggedInSession(token, user)) {
      dispatch(startDemoSession())
    }
    navigate('/dashboard')
  }

  return (
    <section
      className="relative min-h-[calc(100dvh-4rem)] gradient-bg-hero overflow-hidden flex items-center pt-8 sm:pt-12 pb-16"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ perspective: 1400 }}
    >
      {/* Full-bleed cursor-reactive 3D background */}
      {show3D && (
        <Suspense fallback={null}>
          <div className="absolute inset-0 pointer-events-none opacity-[0.55] lg:opacity-[0.65]">
            <HeroScene3D
              fullBleed
              mouseX={springX}
              mouseY={springY}
              className="w-full h-full min-h-[600px]"
            />
          </div>
        </Suspense>
      )}

      <AnimatedGridBackground parallaxX={springX} parallaxY={springY} />

      <motion.div style={{ x: auroraX, y: auroraY }} className="absolute inset-0 pointer-events-none">
        <div
          className="absolute top-16 left-[8%] w-72 h-72 rounded-full opacity-25 blur-3xl animate-aurora"
          style={{ background: 'radial-gradient(circle, #86efac, transparent 70%)' }}
        />
        <div
          className="absolute bottom-16 right-[8%] w-64 h-64 rounded-full opacity-20 blur-3xl animate-aurora-delayed"
          style={{ background: 'radial-gradient(circle, #4ade80, transparent 70%)' }}
        />
      </motion.div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-2 gap-10 lg:gap-16 items-center w-full z-10">
        {/* Left content — subtle parallax opposite direction */}
        <motion.div style={{ x: contentX, y: contentY }} className="space-y-8">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.05 }}
          >
            <motion.span
              className="section-badge"
              animate={{ boxShadow: ['0 0 0 rgba(34,197,94,0)', '0 0 20px rgba(34,197,94,0.25)', '0 0 0 rgba(34,197,94,0)'] }}
              transition={{ duration: 3, repeat: Infinity }}
            >
              <Sparkles size={12} className="text-emerald-500" />
              AI-Powered Document Platform
            </motion.span>
          </motion.div>

          <AnimatedHeadline />

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.55 }}
            className="text-base sm:text-lg text-gray-600 leading-relaxed max-w-lg"
          >
            The most powerful AI document platform. Edit PDFs, convert files, build resumes, and chat with your documents — all in one beautiful workspace.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.65 }}
            className="flex flex-col sm:flex-row flex-wrap gap-3 sm:gap-4"
          >
            <button
              type="button"
              onClick={handleStartFree}
              className="btn-primary w-full sm:w-auto text-base px-6 sm:px-8 py-3.5 sm:py-4 rounded-2xl group justify-center relative overflow-hidden"
            >
              <motion.span
                className="absolute inset-0 bg-gradient-to-r from-transparent via-white/25 to-transparent -skew-x-12"
                animate={{ x: ['-120%', '220%'] }}
                transition={{ duration: 2.5, repeat: Infinity, repeatDelay: 1.5 }}
              />
              <span className="relative flex items-center gap-2">
                Start for Free
                <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
              </span>
            </button>
            <Link to="/features" className="btn-secondary w-full sm:w-auto text-base px-6 sm:px-8 py-3.5 sm:py-4 rounded-2xl justify-center hover:scale-[1.02] active:scale-[0.98]">
              Explore Features
            </Link>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.75 }}
            className="flex flex-wrap gap-2"
          >
            {['No credit card', 'Free forever plan', 'GDPR compliant', '256-bit encrypted'].map((f, i) => (
              <motion.span
                key={f}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.8 + i * 0.06 }}
                className="feature-pill text-xs hover:border-emerald-300 hover:shadow-glow-sm transition-all duration-300"
              >
                <span className="w-4 h-4 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">✓</span>
                {f}
              </motion.span>
            ))}
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.9 }}
            className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-gray-100/80"
          >
            {stats.map((s, i) => (
              <motion.div
                key={s.label}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
                className="text-center group"
              >
                <div className="font-display text-xl sm:text-2xl font-bold gradient-text group-hover:scale-110 transition-transform inline-block">
                  {s.value}
                </div>
                <div className="text-[10px] sm:text-xs text-gray-500 mt-0.5">{s.label}</div>
              </motion.div>
            ))}
          </motion.div>
        </motion.div>

        {/* Right visual — stronger cursor parallax */}
        <motion.div
          style={{
            x: visualX,
            y: visualY,
            rotateY: visualRotateY,
            rotateX: visualRotateX,
            transformStyle: 'preserve-3d',
          }}
          className="relative flex items-center justify-center h-[340px] sm:h-[380px] lg:h-[420px]"
        >
          {!show3D && (
            <>
              <motion.div
                style={{ rotate: ringRotate }}
                className="absolute w-64 sm:w-72 h-64 sm:h-72 rounded-full border border-emerald-200/40"
              />
              <motion.div
                animate={{ rotate: -360 }}
                transition={{ duration: 16, repeat: Infinity, ease: 'linear' }}
                className="absolute w-48 sm:w-56 h-48 sm:h-56 rounded-full border border-emerald-300/30"
              />
            </>
          )}

          <TiltCard className="z-10" intensity={8}>
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.35, type: 'spring', stiffness: 90 }}
            >
              <HeroPreviewCard />
            </motion.div>
          </TiltCard>
        </motion.div>
      </div>
    </section>
  )
}
