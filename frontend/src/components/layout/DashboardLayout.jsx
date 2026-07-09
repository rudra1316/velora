import Navbar from './Navbar.jsx'

export default function DashboardLayout({
  children,
  title,
  subtitle,
  hideHeader = false,
  compact = false,
}) {
  return (
    <div className="min-h-screen bg-[#f7faf8]">
      <Navbar />
      <main className={`${compact ? 'pt-14 md:pt-16' : 'pt-14 md:pt-16'} min-h-screen`}>
        {!hideHeader && (title || subtitle) && (
          <div className="page-header-bar">
            <div className="page-content py-4 sm:py-6">
              {title && (
                <h1 className="text-xl sm:text-2xl font-bold text-gray-900 font-display tracking-tight">
                  {title}
                </h1>
              )}
              {subtitle && (
                <p className="text-sm text-gray-500 mt-1">{subtitle}</p>
              )}
            </div>
          </div>
        )}
        <div className={`page-content ${compact ? 'py-3 sm:py-4' : 'py-5 sm:py-8'}`}>{children}</div>
      </main>
    </div>
  )
}
