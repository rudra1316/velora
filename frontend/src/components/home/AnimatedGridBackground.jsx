import { motion, useTransform } from 'framer-motion'

export default function AnimatedGridBackground({ parallaxX, parallaxY }) {
  const gridX = useTransform(parallaxX, [-500, 500], [-30, 30])
  const gridY = useTransform(parallaxY, [-300, 300], [-20, 20])
  const blob1X = useTransform(parallaxX, [-500, 500], [-50, 50])
  const blob1Y = useTransform(parallaxY, [-300, 300], [-35, 35])
  const blob2X = useTransform(parallaxX, [-500, 500], [40, -40])

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      <motion.div
        className="absolute inset-0 opacity-[0.045]"
        style={{
          x: gridX,
          y: gridY,
          backgroundImage: 'linear-gradient(#16a34a 1px, transparent 1px), linear-gradient(90deg, #16a34a 1px, transparent 1px)',
          backgroundSize: '60px 60px',
        }}
        animate={{ backgroundPosition: ['0px 0px', '60px 60px'] }}
        transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
      />
      <div
        className="absolute inset-0 opacity-30"
        style={{
          background: 'radial-gradient(ellipse 80% 60% at 50% 40%, transparent 40%, #f0fdf4 85%)',
        }}
      />
      <motion.div
        className="absolute -top-1/4 left-1/4 w-[500px] h-[500px] rounded-full blur-3xl"
        style={{
          x: blob1X,
          y: blob1Y,
          background: 'radial-gradient(circle, rgba(134,239,172,0.35), transparent 70%)',
        }}
        animate={{ scale: [1, 1.08, 0.95, 1] }}
        transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute bottom-0 right-1/4 w-[420px] h-[420px] rounded-full blur-3xl"
        style={{
          x: blob2X,
          background: 'radial-gradient(circle, rgba(74,222,128,0.25), transparent 70%)',
        }}
        animate={{ y: [0, 25, -15, 0] }}
        transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
      />
    </div>
  )
}
