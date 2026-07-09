import { useEffect, useState } from 'react'

/** Returns 'mobile' (<640), 'tablet' (<1024), or 'desktop' */
export function useBreakpoint() {
  const [breakpoint, setBreakpoint] = useState(() => getBreakpoint())

  useEffect(() => {
    const onResize = () => setBreakpoint(getBreakpoint())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  return breakpoint
}

function getBreakpoint() {
  if (typeof window === 'undefined') return 'desktop'
  const w = window.innerWidth
  if (w < 640) return 'mobile'
  if (w < 1024) return 'tablet'
  return 'desktop'
}

export function useIsMobile() {
  const bp = useBreakpoint()
  return bp === 'mobile'
}
