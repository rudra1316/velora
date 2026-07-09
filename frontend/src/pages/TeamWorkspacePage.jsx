import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { Users, FileText, Mail, Loader2 } from 'lucide-react'
import DashboardLayout from '../components/layout/DashboardLayout.jsx'
import PlanGate from '../components/plan/PlanGate.jsx'
import api from '../services/api.js'
import { getUserErrorMessage } from '../utils/userError.js'

export default function TeamWorkspacePage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviting, setInviting] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const res = await api.get('/team/overview')
      setData(res.data)
    } catch (err) {
      toast.error(getUserErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const invite = async () => {
    if (!inviteEmail.trim()) return
    setInviting(true)
    try {
      const res = await api.post('/team/members/invite', { email: inviteEmail.trim() })
      toast.success(res.data.message || 'Invitation sent')
      setInviteEmail('')
      load()
    } catch (err) {
      toast.error(getUserErrorMessage(err))
    } finally {
      setInviting(false)
    }
  }

  return (
    <DashboardLayout title="Team Workspace" subtitle="Shared workspace for your team">
      <PlanGate
        feature="team_workspace"
        title="Team workspace"
        message="Upgrade to Team to unlock shared workspace, members, and document library."
        requiredPlan="team"
      >
        {loading ? (
          <div className="flex justify-center py-16"><Loader2 className="animate-spin text-emerald-600" /></div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card p-5">
              <h3 className="font-bold text-gray-900 mb-1">{data?.workspace?.workspaceName}</h3>
              <p className="text-sm text-gray-500 mb-4">
                {data?.activeMembers || 1} active members · up to {data?.memberLimit || 5} seats
              </p>
              <div className="space-y-2">
                {(data?.workspace?.members || []).map(member => (
                  <div key={member.email} className="flex items-center justify-between rounded-xl border border-gray-100 px-3 py-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Users size={15} className="text-emerald-600 shrink-0" />
                      <span className="text-sm font-medium text-gray-800 truncate">{member.email}</span>
                    </div>
                    <span className="text-xs font-semibold uppercase text-gray-400">{member.status}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex gap-2">
                <input
                  value={inviteEmail}
                  onChange={e => setInviteEmail(e.target.value)}
                  placeholder="teammate@company.com"
                  className="input-field flex-1"
                />
                <button onClick={invite} disabled={inviting} className="btn-primary shrink-0">
                  {inviting ? <Loader2 size={16} className="animate-spin" /> : <Mail size={16} />}
                  Invite
                </button>
              </div>
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="card p-5">
              <h3 className="font-bold text-gray-900 mb-4">Team document library</h3>
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {(data?.recentDocuments || []).length === 0 ? (
                  <p className="text-sm text-gray-500">No team documents yet.</p>
                ) : data.recentDocuments.map(doc => (
                  <div key={doc.id} className="flex items-center gap-2 rounded-xl border border-gray-100 px-3 py-2.5">
                    <FileText size={15} className="text-emerald-600 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-800 truncate">{doc.operation}</p>
                      <p className="text-xs text-gray-400">{new Date(doc.createdAt).toLocaleString()}</p>
                    </div>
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
