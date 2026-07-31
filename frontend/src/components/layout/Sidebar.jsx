import { useEffect, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useDispatch, useSelector } from 'react-redux'
import { setSidebarOpen, toggleSidebar } from '../../redux/slices/uiSlice.js'
import { logoutSession } from '../../services/authService.js'
import { sanitizeImageUrl } from '../../utils/safeUrl.js'
import {
  FileText, LayoutDashboard, FileStack, Edit3, RefreshCw,
  User2, Bot, CreditCard, Settings, LogOut, ChevronLeft,
  ChevronRight, Sparkles, Headphones,
} from 'lucide-react'

const navItems = [
  { icon: LayoutDashboard, label: 'Dashboard', to: '/dashboard' },
  { icon: FileStack, label: 'PDF Tools', to: '/tools/pdf' },
  { icon: Edit3, label: 'PDF Editor', to: '/tools/editor' },
  { icon: RefreshCw, label: 'Converter', to: '/tools/convert' },
  { icon: User2, label: 'Resume Builder', to: '/tools/resume' },
  { icon: Bot, label: 'AI Assistant', to: '/tools/ai' },
  { icon: CreditCard, label: 'Pricing', to: '/pricing' },
]

const proNavItems = [
  { icon: Headphones, label: 'Support', to: '/dashboard/support' },
]

export default function Sidebar() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { sidebarOpen } = useSelector(s => s.ui)
  const { user } = useSelector(s => s.auth)
  const [isDesktop, setIsDesktop] = useState(false)

  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px)')
    const sync = (event) => setIsDesktop(event.matches)
    sync(media)
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])

  const handleNavClick = () => {
    if (!isDesktop) dispatch(setSidebarOpen(false))
  }

  return (
    <motion.aside
      initial={false}
      animate={isDesktop
        ? { width: sidebarOpen ? 256 : 72, x: 0 }
        : { width: 256, x: sidebarOpen ? 0 : -280 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className="fixed left-0 top-0 bottom-0 z-40 flex flex-col overflow-hidden bg-white border-r border-gray-100 shadow-sm"
    >
      {/* Logo */}
      <div className="flex items-center justify-between px-4 py-5 border-b border-gray-100">
        <AnimatePresence>
          {sidebarOpen && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center"
                style={{ background: 'linear-gradient(135deg, #22c55e, #16a34a)' }}>
                <FileText size={15} className="text-white" />
              </div>
              <span className="font-display font-bold text-gray-900">Doc<span className="gradient-text">Flow</span></span>
            </motion.div>
          )}
        </AnimatePresence>
        <button onClick={() => dispatch(toggleSidebar())}
          className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-emerald-50 text-gray-500 hover:text-emerald-600 transition-colors ml-auto">
          {sidebarOpen ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
        </button>
      </div>

      {/* AI Badge */}
      {sidebarOpen && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mx-3 mt-3 mb-1">
          <div className="card-green px-3 py-2 flex items-center gap-2 rounded-xl">
            <Sparkles size={14} className="text-emerald-600 shrink-0" />
            <span className="text-xs font-semibold text-emerald-700">AI-Powered Platform</span>
          </div>
        </motion.div>
      )}

      {/* Nav */}
      <nav className="flex-1 px-2 py-3 space-y-0.5 overflow-y-auto scrollbar-thin">
        {navItems.map(({ icon: Icon, label, to }) => (
          <NavLink key={to} to={to} end={to === '/dashboard'} onClick={handleNavClick}
            className={({ isActive }) => `
              flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 cursor-pointer font-medium text-sm group
              ${isActive ? 'bg-emerald-100 text-emerald-700 font-semibold' : 'text-gray-600 hover:bg-emerald-50 hover:text-emerald-700'}
            `}
          >
            <Icon size={18} className="shrink-0" />
            <AnimatePresence>
              {sidebarOpen && (
                <motion.span initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }}
                  className="whitespace-nowrap">
                  {label}
                </motion.span>
              )}
            </AnimatePresence>
          </NavLink>
        ))}
        {proNavItems.map(({ icon: Icon, label, to }) => (
          <NavLink key={to} to={to} onClick={handleNavClick}
            className={({ isActive }) => `
              flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 cursor-pointer font-medium text-sm group
              ${isActive ? 'bg-emerald-100 text-emerald-700 font-semibold' : 'text-gray-600 hover:bg-emerald-50 hover:text-emerald-700'}
            `}
          >
            <Icon size={18} className="shrink-0" />
            <AnimatePresence>
              {sidebarOpen && (
                <motion.span initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }}
                  className="whitespace-nowrap">
                  {label}
                </motion.span>
              )}
            </AnimatePresence>
          </NavLink>
        ))}
      </nav>

      {/* User section */}
      <div className="border-t border-gray-100 p-3 space-y-1">
        <NavLink to="/dashboard/settings" onClick={handleNavClick}
          className={({ isActive }) => `
            flex items-center gap-3 px-3 py-2.5 rounded-xl w-full transition-colors text-sm font-medium
            ${isActive ? 'bg-emerald-100 text-emerald-700 font-semibold' : 'text-gray-600 hover:bg-emerald-50 hover:text-emerald-700'}
          `}>
          <Settings size={18} className="shrink-0" />
          {sidebarOpen && <span>Settings</span>}
        </NavLink>
        <button onClick={async () => { await logoutSession(dispatch, user); navigate('/'); handleNavClick() }}
          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-red-500 hover:bg-red-50 w-full transition-colors text-sm font-medium">
          <LogOut size={18} className="shrink-0" />
          {sidebarOpen && <span>Logout</span>}
        </button>
        {sidebarOpen && user && (
          <div className="mt-2 p-3 rounded-xl bg-emerald-50 border border-emerald-100">
            <div className="flex items-center gap-2.5">
              {sanitizeImageUrl(user.profilePicture) ? (
                <img src={sanitizeImageUrl(user.profilePicture)} alt="Profile" className="h-8 w-8 rounded-full object-cover" />
              ) : (
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-sm"
                  style={{ background: 'linear-gradient(135deg, #22c55e, #16a34a)' }}>
                  {(user.name || user.email || 'U')[0].toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold text-gray-800 truncate">{user.name || 'User'}</p>
                <p className="text-xs text-gray-500 truncate capitalize">{user.plan || 'free'} plan</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </motion.aside>
  )
}
