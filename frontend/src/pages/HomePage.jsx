import { motion } from 'framer-motion'
import HeroSection from '../components/ui/HeroSection.jsx'
import MarqueeStrip from '../components/home/MarqueeStrip.jsx'
import HowItWorks from '../components/home/HowItWorks.jsx'
import FeaturesGrid from '../components/ui/FeaturesGrid.jsx'
import ToolsShowcase from '../components/ui/ToolsShowcase.jsx'
import TestimonialsCTA from '../components/ui/TestimonialsCTA.jsx'

export default function HomePage() {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }}>
      <HeroSection />
      <MarqueeStrip />
      <HowItWorks />
      <FeaturesGrid />
      <ToolsShowcase />
      <TestimonialsCTA />
    </motion.div>
  )
}
