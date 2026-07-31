import { useState, useEffect, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useDispatch, useSelector } from 'react-redux'
import {
  ChevronDown, ChevronUp, Menu, X, Zap,
  LayoutGrid, LogOut, Settings, Sparkles,
} from 'lucide-react'
import { logoutSession } from '../../services/authService.js'
import VeloraLogo from '../brand/VeloraLogo.jsx'
import { sanitizeImageUrl } from '../../utils/safeUrl.js'
import { quickNavLinks, toolCategories, convertMenuCategories } from '../../config/siteTools.js'
import { isDemoUser } from '../../utils/authSession.js'

function isLinkActive(pathname, search, href) {
  const [path, query] = href.split('?')
  if (pathname !== path) return false
  if (!query) return !search || pathname === path
  return search.includes(query.split('=')[1]?.split('&')[0] || '')
}

function isAuthenticated(user, token) {
  return Boolean(user && token)
}

function MegaMenuPanel({ categories, onClose, columns = 6 }) {
  const gridClass = columns === 4
    ? 'grid-cols-2 sm:grid-cols-4'
    : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'

  return (
    <div className="nav-mega-panel">
      <div className="w-full px-3 sm:px-4 lg:px-5 py-5 sm:py-6">
        <div className={`grid ${gridClass} gap-x-5 gap-y-5 sm:gap-x-6 sm:gap-y-6`}>
          {categories.map(cat => (
            <div key={cat.title}>
              <p className="nav-mega-category">{cat.title}</p>
              <ul className="space-y-0.5">
                {cat.items.map(item => {
                  const Icon = item.icon
                  return (
                    <li key={item.href + item.label}>
                      <Link to={item.href} onClick={onClose} className="nav-mega-item group">
                        <span className={`nav-mega-icon ${item.iconBg}`}>
                          <Icon size={14} strokeWidth={2.2} />
                        </span>
                        <span className="nav-mega-label">{item.label}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function MobileToolsDrawer({ open, onClose, user, token, onLogout }) {
  const [convertExpanded, setConvertExpanded] = useState(false)
  const [allExpanded, setAllExpanded] = useState(true)
  const loggedIn = isAuthenticated(user, token)

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] bg-gray-900/40 backdrop-blur-sm md:hidden"
            onClick={onClose}
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            className="fixed top-0 right-0 bottom-0 z-[70] w-[min(100%,340px)] bg-white shadow-2xl flex flex-col md:hidden"
          >
            <div className="flex items-center justify-between border-b border-gray-100 px-4 py-4">
              <div className="flex items-center gap-2">
                <VeloraLogo size="sm" />
              </div>
              <button type="button" onClick={onClose} className="nav-icon-btn" aria-label="Close menu">
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-2">Quick tools</p>
                <div className="grid grid-cols-2 gap-2">
                  {quickNavLinks.filter(l => !l.hasMenu).map(link => (
                    <Link key={link.label} to={link.href} onClick={onClose} className="nav-mobile-pill">
                      {link.label}
                    </Link>
                  ))}
                </div>
              </div>

              <div>
                <button type="button" onClick={() => setConvertExpanded(v => !v)} className="nav-mobile-section-btn">
                  Convert PDF
                  {convertExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>
                {convertExpanded && (
                  <div className="mt-2 space-y-3 pl-1">
                    {convertMenuCategories.map(cat => (
                      <div key={cat.title}>
                        <p className="text-[10px] font-bold uppercase text-gray-400 mb-1.5">{cat.title}</p>
                        <div className="space-y-0.5">
                          {cat.items.map(item => (
                            <Link key={item.href + item.label} to={item.href} onClick={onClose} className="nav-mobile-link">
                              {item.label}
                            </Link>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <button type="button" onClick={() => setAllExpanded(v => !v)} className="nav-mobile-section-btn text-emerald-700">
                  All PDF Tools
                  {allExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>
                {allExpanded && (
                  <div className="mt-2 space-y-3 pl-1">
                    {toolCategories.map(cat => (
                      <div key={cat.title}>
                        <p className="text-[10px] font-bold uppercase text-gray-400 mb-1.5">{cat.title}</p>
                        <div className="grid grid-cols-1 gap-0.5">
                          {cat.items.map(item => {
                            const Icon = item.icon
                            return (
                              <Link key={item.href + item.label} to={item.href} onClick={onClose} className="nav-mobile-tool-row">
                                <span className={`nav-mega-icon ${item.iconBg}`}><Icon size={13} /></span>
                                {item.label}
                              </Link>
                            )
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="border-t border-gray-100 pt-3 space-y-1">
                <Link to="/dashboard" onClick={onClose} className="nav-mobile-link font-semibold">Dashboard</Link>
                <Link to="/features" onClick={onClose} className="nav-mobile-link">Features</Link>
                <Link to="/pricing" onClick={onClose} className="nav-mobile-link">Pricing</Link>
              </div>
            </div>

            <div className="border-t border-gray-100 p-4 space-y-2 bg-gray-50/80">
              {loggedIn ? (
                <>
                  <div className="flex items-center gap-3 rounded-xl border border-emerald-100 bg-white px-3 py-3 mb-1">
                    {sanitizeImageUrl(user.profilePicture) ? (
                      <img src={sanitizeImageUrl(user.profilePicture)} alt="" className="h-10 w-10 rounded-full object-cover shrink-0" />
                    ) : (
                      <div className="h-10 w-10 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white text-sm font-bold shrink-0">
                        {(user.name || user.email || 'U')[0].toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-gray-900 truncate">{user.name || 'Account'}</p>
                      <p className="text-xs text-gray-500 truncate">{user.email}</p>
                    </div>
                  </div>
                  <Link to="/dashboard" onClick={onClose} className="btn-primary w-full justify-center text-sm py-3">
                    <LayoutGrid size={14} /> Dashboard
                  </Link>
                  <Link to="/dashboard/settings" onClick={onClose} className="btn-secondary w-full justify-center text-sm py-2.5">
                    <Settings size={14} /> Settings
                  </Link>
                  <button
                    type="button"
                    onClick={() => { onLogout(); onClose() }}
                    className="btn-secondary w-full justify-center text-sm py-2.5 text-red-600 border-red-100 hover:bg-red-50"
                  >
                    <LogOut size={14} /> Logout
                  </button>
                </>
              ) : (
                <>
                  <Link to="/auth?mode=signup" onClick={onClose} className="btn-primary w-full justify-center text-sm py-3">
                    <Zap size={14} /> Sign Up
                  </Link>
                  <Link to="/auth?mode=login" onClick={onClose} className="btn-secondary w-full justify-center text-sm py-2.5">
                    Login
                  </Link>
                </>
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [allToolsOpen, setAllToolsOpen] = useState(false)
  const [convertOpen, setConvertOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const navRef = useRef(null)
  const loc = useLocation()
  const navigate = useNavigate()
  const dispatch = useDispatch()
  const user = useSelector(s => s.auth.user)
  const token = useSelector(s => s.auth.token)
  const loggedIn = isAuthenticated(user, token)
  const isDemo = isDemoUser(user)

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 6)
    window.addEventListener('scroll', handler)
    return () => window.removeEventListener('scroll', handler)
  }, [])

  useEffect(() => {
    setAllToolsOpen(false)
    setConvertOpen(false)
    setMobileOpen(false)
    setUserMenuOpen(false)
  }, [loc.pathname, loc.search])

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [mobileOpen])

  useEffect(() => {
    const onOutside = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) {
        setAllToolsOpen(false)
        setConvertOpen(false)
        setUserMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', onOutside)
    return () => document.removeEventListener('mousedown', onOutside)
  }, [])

  const closeMenus = () => {
    setAllToolsOpen(false)
    setConvertOpen(false)
    setUserMenuOpen(false)
  }

  const megaOpen = allToolsOpen || convertOpen

  const navLinkClass = (href, activeOverride) => {
    const active = activeOverride ?? isLinkActive(loc.pathname, loc.search, href)
    return `nav-top-link ${active ? 'nav-top-link-active' : ''}`
  }

  const handleLogout = async () => {
    await logoutSession(dispatch, user)
    closeMenus()
    setMobileOpen(false)
    navigate('/')
  }

  const UserMenu = () => (
    <AnimatePresence>
      {userMenuOpen && (
        <motion.div
          initial={{ opacity: 0, y: 6, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 6, scale: 0.97 }}
          className="absolute right-0 top-full mt-2 w-56 rounded-2xl border border-gray-100 bg-white shadow-xl py-2 z-50"
        >
          {user && (
            <div className="px-4 py-3 border-b border-gray-100">
              <p className="text-sm font-semibold text-gray-900 truncate">{user.name || 'User'}</p>
              <p className="text-xs text-gray-500 truncate">{user.email}</p>
              {isDemo && (
                <span className="mt-2 inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800">
                  Demo Account
                </span>
              )}
            </div>
          )}
          <Link to="/dashboard" onClick={closeMenus} className="nav-dropdown-link">
            <LayoutGrid size={16} /> Dashboard
          </Link>
          <Link to="/dashboard/settings" onClick={closeMenus} className="nav-dropdown-link">
            <Settings size={16} /> Settings
          </Link>
          <button type="button" onClick={handleLogout} className="nav-dropdown-link text-red-600 w-full">
            <LogOut size={16} /> Logout
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )

  return (
    <>
      <header
        ref={navRef}
        className={`nav-header ${scrolled || megaOpen ? 'nav-header-scrolled' : ''}`}
        onMouseLeave={() => { setAllToolsOpen(false); setConvertOpen(false) }}
      >
        <nav className="nav-bar">
          <div className="w-full px-3 sm:px-4 lg:px-5">
            <div className="flex items-center justify-between h-14 md:h-16 gap-2 sm:gap-4">
              {/* Logo */}
              <Link to="/" className="nav-brand group shrink-0" onClick={closeMenus}>
                <VeloraLogo size="md" className="group-hover:scale-[1.02] transition-transform" />
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/80">
                  <Sparkles size={9} /> AI
                </span>
              </Link>

              {/* Tablet + Desktop center nav */}
              <div className="hidden md:flex items-center gap-0.5 flex-1 justify-center min-w-0 overflow-x-auto scrollbar-none">
                {quickNavLinks.map(link => {
                  if (link.hasMenu) {
                    return (
                      <button
                        key={link.label}
                        type="button"
                        onMouseEnter={() => { setConvertOpen(true); setAllToolsOpen(false) }}
                        onClick={() => { setConvertOpen(v => !v); setAllToolsOpen(false) }}
                        className={`${navLinkClass(link.href, convertOpen)} flex items-center gap-1 shrink-0`}
                      >
                        <span className="hidden lg:inline">{link.label}</span>
                        <span className="lg:hidden">Convert</span>
                        {convertOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                      </button>
                    )
                  }
                  return (
                    <Link
                      key={link.label}
                      to={link.href}
                      className={`${navLinkClass(link.href)} shrink-0`}
                      onClick={closeMenus}
                      onMouseEnter={() => { setConvertOpen(false); setAllToolsOpen(false) }}
                    >
                      <span className="hidden lg:inline">{link.label}</span>
                      <span className="lg:hidden">{link.label.replace(' PDF', '')}</span>
                    </Link>
                  )
                })}

                <button
                  type="button"
                  onMouseEnter={() => { setAllToolsOpen(true); setConvertOpen(false) }}
                  onClick={() => { setAllToolsOpen(v => !v); setConvertOpen(false) }}
                  className={`${navLinkClass('/tools/pdf', allToolsOpen)} flex items-center gap-1 shrink-0 ml-0.5`}
                >
                  <span className="hidden lg:inline">All PDF Tools</span>
                  <span className="lg:hidden">All Tools</span>
                  {allToolsOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                </button>
              </div>

              {/* Right actions — tablet + desktop */}
              <div className="hidden md:flex items-center gap-1.5 shrink-0">
                <Link to="/features" className="nav-ghost-link hidden md:inline-flex">Features</Link>
                <Link to="/pricing" className="nav-ghost-link hidden md:inline-flex">Pricing</Link>

                {loggedIn ? (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setUserMenuOpen(v => !v)}
                      className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white pl-1.5 pr-3 py-1.5 hover:border-emerald-200 hover:bg-emerald-50/50 transition-all"
                    >
                      {sanitizeImageUrl(user.profilePicture) ? (
                        <img src={sanitizeImageUrl(user.profilePicture)} alt="" className="h-8 w-8 rounded-full object-cover" />
                      ) : (
                        <div className="h-8 w-8 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white text-xs font-bold">
                          {(user.name || user.email || 'U')[0].toUpperCase()}
                        </div>
                      )}
                      <span className="text-sm font-semibold text-gray-700 max-w-[80px] truncate hidden lg:inline">
                        {user.name?.split(' ')[0] || 'Account'}
                      </span>
                      <ChevronDown size={14} className="text-gray-400" />
                    </button>
                    <UserMenu />
                  </div>
                ) : (
                  <>
                    <Link to="/auth?mode=login" className="nav-ghost-link font-semibold">Login</Link>
                    <Link to="/auth?mode=signup" className="nav-cta-btn">
                      <Zap size={14} /> <span className="hidden lg:inline">Sign up</span><span className="lg:hidden">Start</span>
                    </Link>
                  </>
                )}
              </div>

              {/* Mobile menu button */}
              <button
                type="button"
                className="md:hidden nav-icon-btn"
                onClick={() => setMobileOpen(true)}
                aria-label="Open menu"
              >
                <Menu size={22} />
              </button>
            </div>
          </div>

          {/* Convert PDF tools panel */}
          <AnimatePresence>
            {convertOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2 }}
                className="hidden md:block overflow-hidden"
                onMouseEnter={() => setConvertOpen(true)}
              >
                <MegaMenuPanel categories={convertMenuCategories} onClose={closeMenus} columns={4} />
              </motion.div>
            )}
          </AnimatePresence>

          {/* All PDF tools panel */}
          <AnimatePresence>
            {allToolsOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2 }}
                className="hidden md:block overflow-hidden"
              >
                <MegaMenuPanel categories={toolCategories} onClose={closeMenus} />
              </motion.div>
            )}
          </AnimatePresence>
        </nav>
      </header>

      <MobileToolsDrawer
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        user={user}
        token={token}
        onLogout={handleLogout}
      />
    </>
  )
}
