import { Routes, Route, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useSelector } from 'react-redux'
import DashboardLayout from '../components/layout/DashboardLayout.jsx'
import SettingsPage from './SettingsPage.jsx'
import TeamWorkspacePage from './TeamWorkspacePage.jsx'
import ApiAccessPage from './ApiAccessPage.jsx'
import AnalyticsPage from './AnalyticsPage.jsx'
import SupportPage from './SupportPage.jsx'
import {
  Edit3, RefreshCw, User2, Bot,
  TrendingUp, Clock, FileText, Zap, ArrowRight,
  GitMerge, Scissors, Archive, RotateCw, CheckCircle2, Loader2,
  PenLine,
} from 'lucide-react'
import { isDemoUser, isLoggedInSession } from '../utils/authSession.js'
import { getDemoStats } from '../utils/demoStorage.js'

const quickTools = [
  { icon: GitMerge, label: 'Merge PDF', desc: 'Combine files', href: '/tools/pdf?tool=merge', tone: 'emerald' },
  { icon: Scissors, label: 'Split PDF', desc: 'Extract pages', href: '/tools/pdf?tool=split', tone: 'green' },
  { icon: Archive, label: 'Compress', desc: 'Reduce size', href: '/tools/pdf?tool=compress', tone: 'teal' },
  { icon: Edit3, label: 'Edit PDF', desc: 'Text & pages', href: '/tools/editor', tone: 'violet' },
  { icon: RefreshCw, label: 'Convert', desc: '15 formats', href: '/tools/convert', tone: 'blue' },
  { icon: PenLine, label: 'Sign PDF', desc: 'Add signature', href: '/tools/pdf?tool=sign', tone: 'sky' },
  { icon: User2, label: 'Resume', desc: 'AI builder', href: '/tools/resume', tone: 'amber' },
  { icon: Bot, label: 'AI Chat', desc: 'Ask documents', href: '/tools/ai', tone: 'cyan' },
]

const TONE_STYLES = {
  emerald: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
  green: 'bg-green-50 text-green-600 ring-green-100',
  teal: 'bg-teal-50 text-teal-600 ring-teal-100',
  violet: 'bg-violet-50 text-violet-600 ring-violet-100',
  blue: 'bg-blue-50 text-blue-600 ring-blue-100',
  sky: 'bg-sky-50 text-sky-600 ring-sky-100',
  amber: 'bg-amber-50 text-amber-600 ring-amber-100',
  cyan: 'bg-cyan-50 text-cyan-600 ring-cyan-100',
}

const OPERATION_ICONS = {
  merge: GitMerge,
  split: Scissors,
  compress: Archive,
  rotate: RotateCw,
  watermark: Edit3,
  pagenumbers: FileText,
  'word-to-pdf': RefreshCw,
  'pdf-to-word': RefreshCw,
  'excel-to-pdf': RefreshCw,
  'ppt-to-pdf': RefreshCw,
  'image-to-pdf': RefreshCw,
}

function formatStorage(bytes) {
  if (!bytes) return '0 MB'
  const gb = bytes / (1024 ** 3)
  if (gb >= 1) return `${gb.toFixed(1)} GB`
  const mb = bytes / (1024 ** 2)
  return `${Math.max(mb, 0.1).toFixed(1)} MB`
}

function formatTimeSaved(minutes) {
  if (!minutes) return '0m'
  if (minutes < 60) return `${minutes}m`
  const hours = minutes / 60
  return hours >= 10 ? `${Math.round(hours)}h` : `${hours.toFixed(1)}h`
}

function timeAgo(iso) {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'Yesterday'
  return `${days}d ago`
}

function DashboardHome() {
  const { user, token } = useSelector(s => s.auth)
  const { stats: statsData, recentActivity, loading, syncing } = useSelector(s => s.stats)

  const isLoggedIn = isLoggedInSession(token, user)
  const isDemo = isDemoUser(user)
  const demoStats = isDemo ? getDemoStats() : null
  const demoActivity = demoStats?.recentActivity?.map(act => ({
    id: act.id,
    operation: act.operation,
    action: act.label || act.operation,
    createdAt: act.createdAt,
  })) || []
  const visibleActivity = isLoggedIn ? recentActivity : demoActivity

  const greeting = () => {
    const h = new Date().getHours()
    if (h < 12) return 'Good morning'
    if (h < 17) return 'Good afternoon'
    return 'Good evening'
  }

  const stats = isLoggedIn ? [
    {
      label: 'Documents processed',
      value: String(statsData?.totalDocs ?? 0),
      badge: statsData?.docsToday ? `+${statsData.docsToday} today` : 'No activity today',
      icon: FileText,
    },
    {
      label: 'Time saved',
      value: formatTimeSaved(statsData?.timeSavedMinutesWeek ?? 0),
      badge: 'This week',
      icon: Clock,
    },
    {
      label: 'AI requests',
      value: String(statsData?.aiRequestsTotal ?? 0),
      badge: statsData?.aiRequestsToday ? `+${statsData.aiRequestsToday} today` : 'Ready when you are',
      icon: Zap,
    },
    {
      label: 'Storage used',
      value: formatStorage(statsData?.storageUsedBytes ?? 0),
      badge: `of ${formatStorage(statsData?.storageLimitBytes)} · ${statsData?.plan || user?.plan || 'free'}`,
      icon: TrendingUp,
    },
  ] : isDemo ? [
    {
      label: 'Documents processed',
      value: String(demoStats?.totalDocs ?? 0),
      badge: demoStats?.docsToday ? `+${demoStats.docsToday} today` : 'Saved on this device',
      icon: FileText,
    },
    {
      label: 'Time saved',
      value: '—',
      badge: 'Sign in to track',
      icon: Clock,
    },
    {
      label: 'AI requests',
      value: String(demoStats?.aiRequestsTotal ?? 0),
      badge: 'Local demo chat',
      icon: Zap,
    },
    {
      label: 'Storage used',
      value: 'Local',
      badge: 'Demo mode · this browser',
      icon: TrendingUp,
    },
  ] : [
    { label: 'Documents processed', value: '—', badge: isLoggedIn ? 'Start a tool' : 'Sign in to track', icon: FileText },
    { label: 'Time saved', value: '—', badge: 'This week', icon: Clock },
    { label: 'AI requests', value: '—', badge: isLoggedIn ? 'Try AI chat' : 'Sign in to track', icon: Zap },
    { label: 'Storage used', value: '—', badge: isLoggedIn ? 'Upload to begin' : 'Sign in to track', icon: TrendingUp },
  ]

  return (
    <div className="space-y-8 page-enter">
      {/* Hero */}
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="dashboard-hero"
      >
        <div className="dashboard-hero-glow" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <p className="text-sm font-medium text-emerald-700/90 mb-1">{greeting()}</p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">
              {user?.name ? `Welcome back, ${user.name.split(' ')[0]}` : 'Welcome to Velora'}
            </h1>
            <p className="mt-3 text-sm sm:text-base text-gray-600 leading-relaxed">
              {isLoggedIn
                ? (recentActivity.length
                  ? `You have ${recentActivity.length} recent action${recentActivity.length === 1 ? '' : 's'} in your workspace.`
                  : 'Pick a tool below to merge, edit, convert, or sign your documents.')
                : isDemo
                  ? (visibleActivity.length
                    ? `Demo mode — ${visibleActivity.length} action${visibleActivity.length === 1 ? '' : 's'} saved locally on this device.`
                    : 'Demo mode — try tools freely. Your activity is saved locally until you sign in.')
                  : 'Professional PDF tools in your browser — merge, edit, convert, and sign without uploading to the cloud.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link to="/tools/pdf" className="btn-primary py-3 px-5">
              <Zap size={16} /> Open PDF Tools
            </Link>
            <Link to="/tools/convert" className="btn-secondary py-3 px-5">
              Convert files
            </Link>
          </div>
        </div>
      </motion.section>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {stats.map((s, i) => {
          const Icon = s.icon
          return (
            <motion.div
              key={s.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
              className="stat-card-pro"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="stat-icon-wrap">
                  {loading && isLoggedIn && !statsData ? (
                    <Loader2 size={18} className="text-emerald-600 animate-spin" />
                  ) : (
                    <Icon size={18} className="text-emerald-600" />
                  )}
                </div>
                <span className="stat-badge">{s.badge}</span>
              </div>
              <p className="mt-4 font-display text-3xl font-bold text-gray-900 tracking-tight">
                {loading && isLoggedIn && !statsData ? (
                  <span className="inline-block h-8 w-12 rounded-lg bg-gray-100 animate-pulse" />
                ) : (
                  <motion.span
                    key={s.value}
                    initial={{ opacity: 0.6, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25 }}
                  >
                    {s.value}
                  </motion.span>
                )}
              </p>
              <p className="mt-1 text-sm text-gray-500">{s.label}</p>
            </motion.div>
          )
        })}
      </div>

      {/* Tools + Activity */}
      <div className="grid lg:grid-cols-12 gap-6">
        <section className="lg:col-span-8">
          <div className="panel-card">
            <div className="panel-card-header">
              <div>
                <h2 className="section-title">Quick tools</h2>
                <p className="section-subtitle">Jump straight into your most-used workflows</p>
              </div>
              <Link to="/tools/pdf" className="text-sm font-semibold text-emerald-600 hover:text-emerald-700 inline-flex items-center gap-1">
                View all <ArrowRight size={14} />
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 p-4 sm:p-5 pt-0">
              {quickTools.map((tool, i) => {
                const Icon = tool.icon
                const tone = TONE_STYLES[tool.tone] || TONE_STYLES.emerald
                return (
                  <motion.div
                    key={tool.label}
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.1 + i * 0.04 }}
                  >
                    <Link to={tool.href} className="tool-tile group">
                      <div className={`tool-tile-icon ring-1 ring-inset ${tone}`}>
                        <Icon size={18} strokeWidth={2.2} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-gray-900 group-hover:text-emerald-800 transition-colors truncate">
                          {tool.label}
                        </p>
                        <p className="text-xs text-gray-500 mt-0.5 truncate">{tool.desc}</p>
                      </div>
                    </Link>
                  </motion.div>
                )
              })}
            </div>
          </div>
        </section>

        <section className="lg:col-span-4">
          <div className="panel-card h-full">
            <div className="panel-card-header">
              <div>
                <h2 className="section-title">Recent activity</h2>
                <p className="section-subtitle">Your latest document actions</p>
              </div>
            </div>
            <div className="px-2 pb-2">
              {loading && isLoggedIn ? (
                <div className="empty-state">
                  <Loader2 size={20} className="animate-spin text-emerald-500 mb-2" />
                  <p>Loading activity…</p>
                </div>
              ) : visibleActivity.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-icon">
                    <Clock size={20} />
                  </div>
                  <p className="font-medium text-gray-700">
                    {isLoggedIn ? 'No activity yet' : isDemo ? 'No local activity yet' : 'Sign in to track activity'}
                  </p>
                  <p className="text-xs mt-1 max-w-[220px]">
                    {isLoggedIn
                      ? 'Use any PDF tool and your history will appear here.'
                      : isDemo
                        ? 'Use any tool and your demo history will be saved on this device.'
                        : 'Create an account to save your workspace history.'}
                  </p>
                  {!isLoggedIn && !isDemo && (
                    <Link to="/auth" className="mt-4 text-sm font-semibold text-emerald-600 hover:underline">
                      Sign in →
                    </Link>
                  )}
                </div>
              ) : (
                <ul className="divide-y divide-gray-100">
                  {visibleActivity.map((act, i) => {
                    const Icon = OPERATION_ICONS[act.operation] || FileText
                    return (
                      <motion.li
                        key={act.id || i}
                        initial={{ opacity: 0, x: 8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.05 }}
                        className="activity-row"
                      >
                        <div className="activity-row-icon">
                          <Icon size={14} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-800 truncate">{act.action}</p>
                          <p className="text-xs text-gray-400 mt-0.5">{timeAgo(act.createdAt)}</p>
                        </div>
                        <CheckCircle2 size={14} className="text-emerald-500 shrink-0" />
                      </motion.li>
                    )
                  })}
                </ul>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* AI CTA */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="ai-promo-card"
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="flex items-start gap-4 flex-1">
            <div className="ai-promo-icon">
              <Bot size={24} />
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-900">
                {isLoggedIn ? 'Your personal AI assistant' : 'Try Velora AI'}
              </h3>
              <p className="text-sm text-gray-600 mt-1 leading-relaxed">
                {isLoggedIn
                  ? 'Summarize PDFs, draft cover letters, and chat with your documents privately.'
                  : 'Chat with documents, generate summaries, and get writing help instantly.'}
              </p>
            </div>
          </div>
          <Link to="/tools/ai" className="btn-primary shrink-0 justify-center sm:min-w-[160px]">
            Open AI Chat <ArrowRight size={14} />
          </Link>
        </div>
      </motion.section>
    </div>
  )
}

export default function DashboardPage() {
  return (
    <DashboardLayout hideHeader>
      <Routes>
        <Route index element={<DashboardHome />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="team" element={<TeamWorkspacePage />} />
        <Route path="api" element={<ApiAccessPage />} />
        <Route path="analytics" element={<AnalyticsPage />} />
        <Route path="support" element={<SupportPage />} />
      </Routes>
    </DashboardLayout>
  )
}
