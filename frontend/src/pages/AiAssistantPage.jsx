import { useState, useRef, useEffect, useCallback } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { addMessage, setLoading, clearChat, setUserChat, setMessages } from '../redux/slices/aiSlice.js'
import { motion } from 'framer-motion'
import DashboardLayout from '../components/layout/DashboardLayout.jsx'
import api from '../services/api.js'
import { notifyUserActivity } from '../services/statsSync.js'
import {
  Send, Sparkles, Trash2, Copy,
  FileText, FileSearch, PenLine, User, BrainCircuit, Loader2, Zap
} from 'lucide-react'
import toast from 'react-hot-toast'
import { getUserErrorMessage } from '../utils/userError.js'
import PlanGate from '../components/plan/PlanGate.jsx'
import { isDemoUser, isLoggedInSession } from '../utils/authSession.js'
import { getDemoAiChat, saveDemoAiChat } from '../utils/demoStorage.js'

const quickPrompts = [
  { icon: FileSearch, text: 'Summarize a document', prompt: 'Summarize the key points of a typical business contract and explain each section.' },
  { icon: PenLine, text: 'Write a cover letter', prompt: 'Write a professional cover letter for a software engineer applying to a tech startup.' },
  { icon: BrainCircuit, text: 'Interview questions', prompt: 'Give me 10 tough interview questions for a senior frontend developer role and how to answer them.' },
  { icon: FileText, text: 'Resume tips', prompt: 'What are the top 10 tips to make an ATS-friendly resume that stands out to recruiters?' },
  { icon: Sparkles, text: 'AI writing tips', prompt: 'How can I use AI tools to improve my professional writing and productivity at work?' },
  { icon: Zap, text: 'PDF best practices', prompt: 'What are the best practices for organizing and managing PDF documents in a team environment?' },
]

async function callAI(messages) {
  const res = await api.post('/ai/chat', { messages })
  return res.data.reply || 'No response generated.'
}

function Message({ msg }) {
  const isBot = msg.role === 'bot'
  const copyText = () => { navigator.clipboard.writeText(msg.text); toast.success('Copied!') }

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
      className={`flex gap-3 ${isBot ? '' : 'flex-row-reverse'}`}>
      <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${isBot ? 'bg-gradient-to-br from-emerald-500 to-green-600' : 'bg-gradient-to-br from-gray-700 to-gray-800'
        }`}>
        {isBot ? <Sparkles size={14} className="text-white" /> : <User size={14} className="text-white" />}
      </div>
      <div className={`max-w-[92%] sm:max-w-[80%] group ${isBot ? '' : 'items-end'} flex flex-col gap-1`}>
        <div className={`ai-bubble ${isBot ? 'bot' : 'user'}`}
          style={{ whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>
          {msg.text}
        </div>
        <div className={`flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity ${isBot ? '' : 'flex-row-reverse'}`}>
          <span className="text-xs text-gray-400">{new Date(msg.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
          {isBot && (
            <button onClick={copyText} className="text-gray-300 hover:text-emerald-500 transition-colors">
              <Copy size={11} />
            </button>
          )}
        </div>
      </div>
    </motion.div>
  )
}

function TypingIndicator() {
  return (
    <div className="flex gap-3">
      <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-green-600 flex items-center justify-center">
        <Sparkles size={14} className="text-white" />
      </div>
      <div className="ai-bubble bot flex items-center gap-1.5 px-4 py-3">
        {[0, 1, 2].map(i => (
          <motion.div key={i} animate={{ y: [0, -4, 0] }}
            transition={{ repeat: Infinity, duration: 0.8, delay: i * 0.15 }}
            className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
        ))}
      </div>
    </div>
  )
}

export default function AiAssistantPage() {
  const dispatch = useDispatch()
  const { messages, loading, userId: chatUserId } = useSelector(s => s.ai)
  const { user, token } = useSelector(s => s.auth)
  const [input, setInput] = useState('')
  const [historyLoading, setHistoryLoading] = useState(false)
  const bottomRef = useRef(null)

  const isLoggedIn = isLoggedInSession(token, user)
  const isDemo = isDemoUser(user)

  useEffect(() => {
    if (!isDemo) return
    const saved = getDemoAiChat()
    if (saved?.length) {
      dispatch(setMessages(saved))
    }
  }, [isDemo, dispatch])

  useEffect(() => {
    if (!isDemo || messages.length === 0) return
    saveDemoAiChat(messages)
  }, [isDemo, messages])

  const loadPersonalChat = useCallback(async () => {
    if (!isLoggedIn) {
      dispatch(setUserChat({ userId: null, messages: null }))
      return
    }
    if (chatUserId === user.id) return

    setHistoryLoading(true)
    try {
      const res = await api.get('/ai/history')
      dispatch(setUserChat({ userId: user.id, messages: res.data.messages }))
    } catch (err) {
      console.error('Failed to load personal chat:', err)
    } finally {
      setHistoryLoading(false)
    }
  }, [isLoggedIn, user?.id, chatUserId, dispatch])

  useEffect(() => {
    loadPersonalChat()
  }, [loadPersonalChat])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  const sendMessage = async (text = input.trim()) => {
    if (!text) return

    const userMsg = { role: 'user', text, time: new Date().toISOString() }
    dispatch(addMessage(userMsg))
    setInput('')
    dispatch(setLoading(true))

    try {
      const allMsgs = [...messages, userMsg]
      const reply = await callAI(allMsgs)
      dispatch(addMessage({ role: 'bot', text: reply, time: new Date().toISOString() }))
      if (isLoggedIn) {
        notifyUserActivity({ operation: 'ai-chat', kind: 'ai' })
      }
    } catch (err) {
      const errText = getUserErrorMessage(err, 'ai')
      dispatch(addMessage({ role: 'bot', text: errText, time: new Date().toISOString() }))
      toast.error(errText)
    } finally {
      dispatch(setLoading(false))
    }
  }

  const handleClearChat = async () => {
    if (isDemo) {
      dispatch(clearChat())
      saveDemoAiChat([])
      toast.success('Demo chat cleared on this device')
      return
    }
    if (isLoggedIn) {
      try {
        const res = await api.delete('/ai/history')
        dispatch(setUserChat({ userId: user.id, messages: res.data.messages }))
        toast.success('Your personal chat was cleared')
        return
      } catch (err) {
        toast.error('Failed to clear chat on server')
      }
    }
    dispatch(clearChat())
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage() }
  }

  return (
    <DashboardLayout title="AI Assistant" subtitle={isLoggedIn ? `Private assistant for ${user.name}` : 'Sign in for your personal AI assistant'}>
      <PlanGate
        feature="all_pdf_tools"
        title="Velora AI Assistant"
        message="Upgrade to Pro for full access to all Velora PDF tools and unlimited document processing."
      >
      <div className="flex flex-col lg:flex-row gap-4 lg:gap-5 lg:h-[calc(100vh-180px)]">
        <div className="w-full lg:w-72 lg:shrink-0 flex flex-col gap-3 lg:gap-4 bg-white/70 border border-gray-100 rounded-2xl p-3 sm:p-4 shadow-sm">
          <div className="flex items-center gap-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm font-medium text-emerald-700 hover:shadow-sm transition-all">
            <Sparkles size={15} />
            <span>{isLoggedIn ? 'Your Personal AI' : 'Velora AI Ready'}</span>
          </div>

          <div>
            <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 px-1">Quick Prompts</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-1">
              {quickPrompts.map(q => {
                const Icon = q.icon
                return (
                  <button key={q.text} onClick={() => sendMessage(q.prompt)}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left border border-transparent hover:bg-emerald-50 hover:border-emerald-200 hover:shadow-sm transition-all duration-200 group">
                    <Icon size={14} className="text-emerald-500 shrink-0" />
                    <span className="text-sm font-medium text-gray-700 group-hover:text-emerald-700 transition-colors">{q.text}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <button onClick={handleClearChat}
            className="flex items-center justify-center lg:justify-start gap-2 px-3 py-2.5 rounded-xl text-red-500 hover:bg-red-50 border border-transparent hover:border-red-100 text-sm font-medium transition-all lg:mt-auto">
            <Trash2 size={14} /> Clear Chat
          </button>
        </div>

        <div className="flex-1 flex flex-col bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden min-h-[65vh] lg:min-h-0">
          <div className="flex items-center gap-3 px-4 sm:px-5 py-4 border-b border-gray-100">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{ background: 'linear-gradient(135deg, #22c55e, #16a34a)' }}>
              <Sparkles size={17} className="text-white" />
            </div>
            <div>
              <p className="font-bold text-gray-900 text-sm">
                {isLoggedIn ? `${user.name}'s AI` : 'Velora AI'}
              </p>
              <p className="text-xs text-emerald-600 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                {historyLoading ? 'Loading your chat...' : 'Ready to help'}
              </p>
            </div>
            <div className="ml-auto hidden sm:block text-xs text-gray-400">{messages.length} messages</div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 scrollbar-thin bg-gradient-to-b from-emerald-50/25 to-white">
            {messages.length === 0 && !loading && !historyLoading && (
              <div className="h-full min-h-[260px] flex items-center justify-center">
                <div className="text-center max-w-md">
                  <div className="mx-auto mb-3 w-11 h-11 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
                    <Sparkles size={18} />
                  </div>
                  <p className="text-base font-semibold text-gray-800">Start chatting with Velora AI</p>
                  <p className="text-sm text-gray-500 mt-1">Choose a quick prompt or type your message below.</p>
                </div>
              </div>
            )}
            {messages.map((msg, i) => <Message key={`${msg.time}-${i}`} msg={msg} />)}
            {loading && <TypingIndicator />}
            <div ref={bottomRef} />
          </div>

          <div className="border-t border-gray-100 p-3 sm:p-4">
            <div className="flex gap-3 items-end">
              <div className="flex-1 relative">
                <textarea
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  rows={1}
                  placeholder="Ask anything about your documents... (Enter to send)"
                  className="input-field resize-none min-h-[44px] max-h-[120px] py-3 pr-4 text-sm"
                  style={{ lineHeight: 1.5 }}
                />
              </div>
              <button onClick={() => sendMessage()} disabled={!input.trim() || loading}
                className="w-11 h-11 rounded-xl flex items-center justify-center text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-glow-sm disabled:opacity-40 shrink-0"
                style={{ background: 'linear-gradient(135deg, #22c55e, #16a34a)' }}>
                {loading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
              </button>
            </div>
            <p className="text-xs text-gray-400 mt-2 text-center">Velora AI can make mistakes. Verify important information.</p>
          </div>
        </div>
      </div>
      </PlanGate>
    </DashboardLayout>
  )
}
