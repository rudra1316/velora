import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Key, Copy, RefreshCw, Trash2, Loader2 } from 'lucide-react'
import DashboardLayout from '../components/layout/DashboardLayout.jsx'
import PlanGate from '../components/plan/PlanGate.jsx'
import api from '../services/api.js'
import { getUserErrorMessage } from '../utils/userError.js'

export default function ApiAccessPage() {
  const [info, setInfo] = useState(null)
  const [newKey, setNewKey] = useState('')
  const [loading, setLoading] = useState(true)
  const [working, setWorking] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const res = await api.get('/team/api-key')
      setInfo(res.data)
    } catch (err) {
      toast.error(getUserErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const generate = async () => {
    setWorking(true)
    try {
      const res = await api.post('/team/api-key')
      setNewKey(res.data.apiKey)
      toast.success('API key generated')
      load()
    } catch (err) {
      toast.error(getUserErrorMessage(err))
    } finally {
      setWorking(false)
    }
  }

  const revoke = async () => {
    setWorking(true)
    try {
      await api.delete('/team/api-key')
      setNewKey('')
      toast.success('API key revoked')
      load()
    } catch (err) {
      toast.error(getUserErrorMessage(err))
    } finally {
      setWorking(false)
    }
  }

  const copyKey = () => {
    if (!newKey) return
    navigator.clipboard.writeText(newKey)
    toast.success('API key copied')
  }

  return (
    <DashboardLayout title="API Access" subtitle="Programmatic access for Team plan">
      <PlanGate
        feature="api_access"
        title="API access"
        message="Upgrade to Team to generate API keys and integrate Velora into your workflows."
        requiredPlan="team"
      >
        {loading ? (
          <div className="flex justify-center py-16"><Loader2 className="animate-spin text-emerald-600" /></div>
        ) : (
          <div className="card p-6 max-w-2xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="h-11 w-11 rounded-xl bg-violet-100 text-violet-600 flex items-center justify-center">
                <Key size={20} />
              </div>
              <div>
                <h3 className="font-bold text-gray-900">Your API key</h3>
                <p className="text-sm text-gray-500">Use this key in the Authorization header for API requests.</p>
              </div>
            </div>

            {newKey ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 mb-4">
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 mb-2">Copy now — shown once</p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 text-sm break-all text-gray-800">{newKey}</code>
                  <button onClick={copyKey} className="btn-secondary py-2 px-3"><Copy size={14} /></button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-gray-600 mb-4">
                {info?.hasApiKey
                  ? `Active key: ${info.apiKeyPreview} · created ${info.apiKeyCreatedAt ? new Date(info.apiKeyCreatedAt).toLocaleDateString() : ''}`
                  : 'No API key generated yet.'}
              </p>
            )}

            <div className="flex flex-wrap gap-3">
              <button onClick={generate} disabled={working} className="btn-primary">
                {working ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
                {info?.hasApiKey ? 'Regenerate key' : 'Generate key'}
              </button>
              {info?.hasApiKey && (
                <button onClick={revoke} disabled={working} className="btn-secondary text-red-600">
                  <Trash2 size={16} /> Revoke key
                </button>
              )}
            </div>

            <div className="mt-6 rounded-xl bg-gray-50 border border-gray-100 p-4 text-sm text-gray-600 space-y-2">
              <p><strong>Base URL:</strong> /api</p>
              <p><strong>Header:</strong> Authorization: Bearer &lt;your-api-key&gt;</p>
              <p>Available endpoints: PDF operations, resume export, and document history.</p>
            </div>
          </div>
        )}
      </PlanGate>
    </DashboardLayout>
  )
}
