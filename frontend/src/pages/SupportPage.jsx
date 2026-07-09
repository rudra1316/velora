import { useState } from 'react'
import toast from 'react-hot-toast'
import { Headphones, Mail, MessageSquare, Send, Loader2 } from 'lucide-react'
import DashboardLayout from '../components/layout/DashboardLayout.jsx'
import { BRAND_NAME } from '../config/brand.js'

export default function SupportPage() {
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    if (!subject.trim() || !message.trim()) {
      toast.error('Please enter a subject and message')
      return
    }
    setSending(true)
    await new Promise(r => setTimeout(r, 600))
    setSending(false)
    toast.success('Support request sent. We will reply within 24 hours.')
    setSubject('')
    setMessage('')
  }

  return (
    <DashboardLayout title="Customer Support" subtitle={`We're here to help with ${BRAND_NAME}`}>
      <div className="grid gap-5 lg:grid-cols-2 max-w-5xl">
          <div className="card p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="h-11 w-11 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
                <Headphones size={20} />
              </div>
              <div>
                <h3 className="font-bold text-gray-900">We are here to help</h3>
                <p className="text-sm text-gray-500">Questions about PDF tools, OCR, or signatures? We typically reply within 24 hours.</p>
              </div>
            </div>
            <ul className="space-y-3 text-sm text-gray-600">
              <li className="flex items-center gap-2"><Mail size={15} className="text-emerald-600" /> support@velora.app</li>
              <li className="flex items-center gap-2"><MessageSquare size={15} className="text-emerald-600" /> Help with PDF tools, OCR, and signatures</li>
            </ul>
          </div>

          <form onSubmit={submit} className="card p-6 space-y-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">Subject</label>
              <input
                value={subject}
                onChange={e => setSubject(e.target.value)}
                className="input-field"
                placeholder="Describe your issue briefly"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">Message</label>
              <textarea
                value={message}
                onChange={e => setMessage(e.target.value)}
                className="input-field min-h-[140px] resize-y"
                placeholder="Tell us what you need help with"
              />
            </div>
            <button type="submit" disabled={sending} className="btn-primary w-full justify-center">
              {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
              Send support request
            </button>
          </form>
        </div>
    </DashboardLayout>
  )
}
