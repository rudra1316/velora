import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Cookie } from 'lucide-react'
import { hasCookieConsent, setCookieConsent } from '../../utils/cookies.js'

const TRUST_POINTS = [
  { label: 'Essential only', tone: 'emerald' },
  { label: 'Encrypted sessions', tone: 'teal' },
  { label: 'No ad tracking', tone: 'slate' },
]

export default function CookieConsent() {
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
          aria-labelledby="cookie-consent-title"
          aria-describedby="cookie-consent-desc"
          initial={{ opacity: 0, y: 32 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 32 }}
          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
          className="cookie-consent-shell"
        >
          <div className="cookie-consent-panel">
            <div className="cookie-consent-grid">
              <div className="cookie-consent-logo-side">
                <div className="cookie-consent-icon-wrap">
                  <Cookie size={42} strokeWidth={1.8} />
                </div>
              </div>

              <div className="cookie-consent-copy">
                <h2 id="cookie-consent-title" className="cookie-consent-title">
                  Cookies &amp; Privacy
                </h2>
                <p id="cookie-consent-desc" className="cookie-consent-text">
                  Velora uses strictly necessary session cookies to keep you signed in safely,
                  remember your workspace preferences, and deliver a seamless document experience.
                  We never use advertising cookies or sell your data.
                </p>
                <div className="cookie-consent-chips">
                  {TRUST_POINTS.map(point => (
                    <span key={point.label} className={`cookie-consent-chip cookie-consent-chip-${point.tone}`}>
                      {point.label}
                    </span>
                  ))}
                </div>
              </div>

              <div className="cookie-consent-actions">
                <button type="button" onClick={accept} className="cookie-consent-accept">
                  <Cookie size={15} />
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
