import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Shield } from 'lucide-react'
import { hasCookieConsent, setCookieConsent } from '../../utils/cookies.js'

const TRUST_POINTS = [
  { label: 'Essential only', tone: 'emerald' },
  { label: 'Encrypted sessions', tone: 'teal' },
  { label: 'No ad tracking', tone: 'slate' },
]

export default function PrivacyNotice() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    setVisible(!hasCookieConsent())
  }, [])

  const accept = () => {
    setCookieConsent()
    setVisible(false)
  }

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="dialog"
          aria-labelledby="privacy-notice-title"
          aria-describedby="privacy-notice-desc"
          initial={{ opacity: 0, y: 32 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 32 }}
          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
          className="privacy-notice-shell"
        >
          <div className="privacy-notice-panel">
            <div className="privacy-notice-grid">
              <div className="privacy-notice-logo-side">
                <div className="privacy-notice-icon-wrap">
                  <Shield size={42} strokeWidth={1.8} />
                </div>
              </div>

              <div className="privacy-notice-copy">
                <h2 id="privacy-notice-title" className="privacy-notice-title">
                  Privacy &amp; Session Storage
                </h2>
                <p id="privacy-notice-desc" className="privacy-notice-text">
                  Velora uses strictly necessary session storage to keep you signed in safely,
                  remember your workspace preferences, and deliver a seamless document experience.
                  We never use advertising trackers or sell your data.
                </p>
                <div className="privacy-notice-chips">
                  {TRUST_POINTS.map(point => (
                    <span key={point.label} className={`privacy-notice-chip privacy-notice-chip-${point.tone}`}>
                      {point.label}
                    </span>
                  ))}
                </div>
              </div>

              <div className="privacy-notice-actions">
                <button type="button" onClick={accept} className="privacy-notice-accept">
                  <Shield size={15} />
                  Accept &amp; Continue
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
