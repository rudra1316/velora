import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { BarChart3, Loader2 } from 'lucide-react'
import DashboardLayout from '../components/layout/DashboardLayout.jsx'
import PlanGate from '../components/plan/PlanGate.jsx'
import api from '../services/api.js'
import { getUserErrorMessage } from '../utils/userError.js'
import { formatStorage } from '../utils/planFeatures.js'

function StatCard({ label, value }) {
  return (
    <div className="card p-4">
      <p className="text-xs font-bold uppercase tracking-wider text-gray-400">{label}</p>
      <p className="mt-2 text-2xl font-bold text-gray-900">{value}</p>
    </div>
  )
}

export default function AnalyticsPage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/team/analytics')
      .then(res => setData(res.data))
      .catch(err => toast.error(getUserErrorMessage(err)))
      .finally(() => setLoading(false))
  }, [])

  return (
    <DashboardLayout title="Advanced Analytics" subtitle="Team usage insights and trends">
      <PlanGate
        feature="analytics"
        title="Advanced analytics"
        message="Upgrade to Team for advanced analytics, usage breakdowns, and team insights."
        requiredPlan="team"
      >
        {loading ? (
          <div className="flex justify-center py-16"><Loader2 className="animate-spin text-emerald-600" /></div>
        ) : (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard label="Total documents" value={data?.summary?.totalDocs ?? 0} />
              <StatCard label="This week" value={data?.summary?.docsThisWeek ?? 0} />
              <StatCard label="AI requests" value={data?.summary?.aiRequestsTotal ?? 0} />
              <StatCard label="Storage used" value={formatStorage(data?.summary?.storageUsedBytes)} />
            </div>

            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card p-5">
              <div className="flex items-center gap-2 mb-4">
                <BarChart3 size={18} className="text-emerald-600" />
                <h3 className="font-bold text-gray-900">Operation breakdown</h3>
              </div>
              <div className="space-y-2">
                {Object.entries(data?.operationBreakdown || {}).length === 0 ? (
                  <p className="text-sm text-gray-500">No activity data yet.</p>
                ) : Object.entries(data.operationBreakdown).map(([op, count]) => (
                  <div key={op} className="flex items-center justify-between rounded-xl border border-gray-100 px-3 py-2.5">
                    <span className="text-sm font-medium text-gray-700">{op}</span>
                    <span className="text-sm font-bold text-emerald-700">{count}</span>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </PlanGate>
    </DashboardLayout>
  )
}
