import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useSelector } from 'react-redux'
import DashboardLayout from '../components/layout/DashboardLayout.jsx'
import {
  User, Mail, Phone, MapPin, Briefcase,
  Code, Award, Plus, Trash2, Download,
  Loader2, Eye, EyeOff, ChevronDown, ChevronUp, Wand2, Save, FolderOpen,
} from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../services/api.js'
import { getUserErrorMessage } from '../utils/userError.js'
import PlanGate from '../components/plan/PlanGate.jsx'
import { requestStatsRefresh } from '../services/statsSync.js'
import useAuthPrompt from '../hooks/useAuthPrompt.jsx'
import { isLoggedInSession, isDemoUser } from '../utils/authSession.js'
import { getDemoResumes, getDemoResume, saveDemoResume, saveDemoResumeDraft, getDemoResumeDraft } from '../utils/demoStorage.js'

const defaultResume = {
  name: 'John Doe',
  title: 'Senior Software Engineer',
  email: 'john@example.com',
  phone: '+1 (555) 000-0000',
  location: 'San Francisco, CA',
  linkedin: 'linkedin.com/in/johndoe',
  summary: 'Passionate software engineer with 5+ years of experience building scalable web applications. Expert in React, Node.js, and cloud technologies.',
  experience: [
    { company: 'Tech Startup', role: 'Senior Engineer', period: '2022 – Present', points: ['Led frontend team of 6 engineers', 'Reduced load time by 40% with optimization', 'Built real-time collaboration features'] },
    { company: 'Digital Agency', role: 'Frontend Developer', period: '2019 – 2022', points: ['Delivered 20+ client projects', 'Implemented CI/CD pipeline', 'Mentored junior developers'] },
  ],
  education: [
    { school: 'State University', degree: 'B.S. Computer Science', period: '2015 – 2019', gpa: '3.8 GPA' },
  ],
  skills: ['React', 'TypeScript', 'Node.js', 'Python', 'AWS', 'Docker', 'PostgreSQL', 'GraphQL'],
  certifications: ['AWS Solutions Architect', 'Google Cloud Professional'],
}

function SectionHeader({ icon: Icon, title, open, onToggle }) {
  return (
    <button onClick={onToggle}
      className="w-full flex items-center justify-between px-4 py-3 bg-emerald-50 rounded-xl hover:bg-emerald-100 transition-colors group">
      <div className="flex items-center gap-2.5">
        <Icon size={15} className="text-emerald-600" />
        <span className="font-bold text-sm text-gray-800">{title}</span>
      </div>
      {open ? <ChevronUp size={14} className="text-gray-400" /> : <ChevronDown size={14} className="text-gray-400" />}
    </button>
  )
}

function ResumePreview({ data }) {
  const sectionColor = '#16a34a'
  return (
    <div className="bg-white rounded-2xl shadow-card border border-gray-100 p-4 sm:p-6 lg:p-8 font-body text-gray-800 text-sm leading-relaxed max-w-[650px] mx-auto"
      style={{ minHeight: 900 }}>
      {/* Header */}
      <div className="text-center pb-6 border-b-2 mb-6" style={{ borderColor: sectionColor }}>
        <h1 className="font-display text-3xl font-bold text-gray-900 mb-1">{data.name}</h1>
        <p className="font-semibold mb-3" style={{ color: sectionColor }}>{data.title}</p>
        <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-gray-500">
          {data.email && <span>✉ {data.email}</span>}
          {data.phone && <span>✆ {data.phone}</span>}
          {data.location && <span>⊙ {data.location}</span>}
          {data.linkedin && <span>🔗 {data.linkedin}</span>}
        </div>
      </div>

      {/* Summary */}
      {data.summary && (
        <div className="mb-5">
          <h2 className="font-bold text-sm uppercase tracking-wider mb-2" style={{ color: sectionColor }}>Professional Summary</h2>
          <p className="text-gray-600 text-xs leading-relaxed">{data.summary}</p>
        </div>
      )}

      {/* Experience */}
      {data.experience?.length > 0 && (
        <div className="mb-5">
          <h2 className="font-bold text-sm uppercase tracking-wider mb-3" style={{ color: sectionColor }}>Experience</h2>
          {data.experience.map((exp, i) => (
            <div key={i} className="mb-4">
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-1 mb-1">
                <div>
                  <p className="font-bold text-sm text-gray-900">{exp.role}</p>
                  <p className="text-xs text-gray-500">{exp.company}</p>
                </div>
                <span className="text-xs text-gray-400 shrink-0 ml-4">{exp.period}</span>
              </div>
              <ul className="space-y-0.5 ml-3">
                {exp.points?.map((pt, j) => (
                  <li key={j} className="text-xs text-gray-600 before:content-['•'] before:mr-2 before:text-emerald-500">{pt}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {/* Education */}
      {data.education?.length > 0 && (
        <div className="mb-5">
          <h2 className="font-bold text-sm uppercase tracking-wider mb-3" style={{ color: sectionColor }}>Education</h2>
          {data.education.map((edu, i) => (
            <div key={i} className="flex flex-col sm:flex-row sm:justify-between gap-1 mb-2">
              <div>
                <p className="font-bold text-sm text-gray-900">{edu.degree}</p>
                <p className="text-xs text-gray-500">{edu.school} {edu.gpa ? `· ${edu.gpa}` : ''}</p>
              </div>
              <span className="text-xs text-gray-400">{edu.period}</span>
            </div>
          ))}
        </div>
      )}

      {/* Skills */}
      {data.skills?.length > 0 && (
        <div className="mb-5">
          <h2 className="font-bold text-sm uppercase tracking-wider mb-3" style={{ color: sectionColor }}>Skills</h2>
          <div className="flex flex-wrap gap-1.5">
            {data.skills.map((s, i) => (
              <span key={i} className="px-2.5 py-1 rounded-lg text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200">{s}</span>
            ))}
          </div>
        </div>
      )}

      {/* Certifications */}
      {data.certifications?.length > 0 && (
        <div>
          <h2 className="font-bold text-sm uppercase tracking-wider mb-2" style={{ color: sectionColor }}>Certifications</h2>
          {data.certifications.map((c, i) => (
            <div key={i} className="flex items-center gap-2 text-xs text-gray-600 mb-1">
              <Award size={11} className="text-emerald-500" /> {c}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default function ResumeBuilderPage() {
  const { user, token } = useSelector(s => s.auth)
  const isLoggedIn = isLoggedInSession(token, user)
  const isDemo = isDemoUser(user)
  const { promptAuthIfDemo } = useAuthPrompt()
  const [data, setData] = useState(defaultResume)
  const [resumeId, setResumeId] = useState(null)
  const [resumeTitle, setResumeTitle] = useState('My Resume')
  const [savedResumes, setSavedResumes] = useState([])
  const [loadingResumes, setLoadingResumes] = useState(false)
  const [saving, setSaving] = useState(false)
  const [preview, setPreview] = useState(true)
  const [sections, setSections] = useState({ basic: true, summary: true, experience: true, education: true, skills: true, certifications: true })
  const [generating, setGenerating] = useState('')
  const [downloading, setDownloading] = useState(false)

  const loadSavedResumes = useCallback(async () => {
    if (isDemo) {
      setSavedResumes(getDemoResumes())
      return
    }
    if (!isLoggedIn) {
      setSavedResumes([])
      return
    }
    setLoadingResumes(true)
    try {
      const res = await api.get('/resume/list')
      setSavedResumes(res.data.resumes || [])
    } catch (err) {
      console.error('Failed to load resumes:', err)
    } finally {
      setLoadingResumes(false)
    }
  }, [isDemo, isLoggedIn])

  useEffect(() => {
    loadSavedResumes()
  }, [loadSavedResumes])

  useEffect(() => {
    if (!isDemo) return
    saveDemoResumeDraft({ data, resumeId, resumeTitle })
  }, [isDemo, data, resumeId, resumeTitle])

  useEffect(() => {
    if (!isDemo) return
    const draft = getDemoResumeDraft()
    if (draft?.data) {
      setData(draft.data)
      setResumeId(draft.resumeId || null)
      setResumeTitle(draft.resumeTitle || 'My Resume')
    }
  }, [isDemo])

  const loadResume = async (id) => {
    if (isDemo) {
      const resume = getDemoResume(id)
      if (resume?.data) {
        setData(resume.data)
        setResumeId(resume.id)
        setResumeTitle(resume.title || 'My Resume')
        toast.success('Resume loaded from local demo storage')
      }
      return
    }
    try {
      const res = await api.get(`/resume/${id}`)
      const resume = res.data.resume
      if (resume?.data) {
        setData(resume.data)
        setResumeId(resume.id)
        setResumeTitle(resume.title || 'My Resume')
        toast.success('Resume loaded from your account')
      }
    } catch (err) {
      toast.error(getUserErrorMessage(err, 'pdf'))
    }
  }

  const saveResume = async () => {
    if (isDemo) {
      setSaving(true)
      try {
        const saved = saveDemoResume({ id: resumeId, title: resumeTitle, data })
        setResumeId(saved.id)
        await loadSavedResumes()
        toast.success('Resume saved locally on this device')
      } finally {
        setSaving(false)
      }
      return
    }
    if (!isLoggedIn) {
      toast.error('Sign in to save resumes to your account')
      return
    }
    setSaving(true)
    try {
      const res = await api.post('/resume/save', {
        id: resumeId,
        title: resumeTitle,
        resumeData: data,
      })
      const saved = res.data.resume
      setResumeId(saved.id)
      setResumeTitle(saved.title)
      await loadSavedResumes()
      requestStatsRefresh()
      toast.success(res.data.message || 'Resume saved!')
    } catch (err) {
      toast.error(getUserErrorMessage(err, 'settings'))
    } finally {
      setSaving(false)
    }
  }

  const startNewResume = () => {
    setData(defaultResume)
    setResumeId(null)
    setResumeTitle('My Resume')
  }

  const toggle = (s) => setSections(prev => ({ ...prev, [s]: !prev[s] }))

  const updateField = (field, value) => setData(prev => ({ ...prev, [field]: value }))

  const addExp = () => setData(prev => ({
    ...prev,
    experience: [...prev.experience, { company: '', role: '', period: '', points: [''] }]
  }))

  const removeExp = (i) => setData(prev => ({
    ...prev, experience: prev.experience.filter((_, idx) => idx !== i)
  }))

  const updateExp = (i, field, val) => setData(prev => {
    const exp = [...prev.experience]; exp[i] = { ...exp[i], [field]: val }; return { ...prev, experience: exp }
  })

  const addEdu = () => setData(prev => ({
    ...prev,
    education: [...(prev.education || []), { school: '', degree: '', period: '', gpa: '' }],
  }))

  const removeEdu = (i) => setData(prev => ({
    ...prev,
    education: (prev.education || []).filter((_, idx) => idx !== i),
  }))

  const updateEdu = (i, field, val) => setData(prev => {
    const education = [...(prev.education || [])]
    education[i] = { ...education[i], [field]: val }
    return { ...prev, education }
  })

  const aiGenerate = async (field) => {
    setGenerating(field)
    try {
      const res = await api.post('/resume/ai-suggest', {
        field,
        name: data.name,
        title: data.title,
      })

      if (field === 'summary') {
        const text = res.data.text || ''
        if (!text.trim()) {
          toast.error('AI returned an empty summary. Try again.')
          return
        }
        updateField('summary', text.trim())
      }

      if (field === 'skills') {
        const skills = res.data.skills || []
        if (!skills.length) {
          toast.error('AI returned no skills. Try again.')
          return
        }
        updateField('skills', skills)
      }

      toast.success(res.data.source === 'local' ? 'Suggestions added' : 'AI generated!')
    } catch (err) {
      toast.error(getUserErrorMessage(err, 'ai'))
    } finally {
      setGenerating('')
    }
  }

  const performDownload = async () => {
    setDownloading(true)
    try {
      const res = await api.post('/resume/generate-pdf', { data }, { responseType: 'blob' })
      const blob = new Blob([res.data], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${(data.name || 'Resume').replace(/\s+/g, '_')}_Resume.pdf`
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      requestStatsRefresh()
      toast.success('Resume downloaded!')
    } catch (err) {
      if (err.response?.data instanceof Blob) {
        try {
          const message = JSON.parse(await err.response.data.text())
          toast.error(message.message || 'Download failed')
        } catch (_) {
          toast.error('Download failed')
        }
      } else {
        toast.error(getUserErrorMessage(err, 'download'))
      }
    } finally {
      setDownloading(false)
    }
  }

  const downloadPDF = async () => {
    if (promptAuthIfDemo(performDownload)) return
    await performDownload()
  }

  return (
    <DashboardLayout title="Resume Builder" subtitle="AI-powered ATS-friendly resumes">
      <PlanGate
        feature="all_pdf_tools"
        title="AI Resume Builder"
        message="Upgrade to Pro for full access to all Velora PDF tools."
      >
      <div className="flex flex-col gap-6 xl:flex-row">
        {/* Form panel */}
        <div className="w-full xl:w-96 xl:shrink-0 space-y-3 xl:overflow-y-auto xl:max-h-[calc(100vh-180px)] scrollbar-thin xl:pr-1">
          {/* Actions */}
          <div className="flex flex-col gap-2">
            <div className="flex flex-col sm:flex-row gap-2">
              <button onClick={() => setPreview(!preview)}
                className="btn-secondary text-sm py-2 px-4 flex-1 justify-center">
                {preview ? <EyeOff size={14} /> : <Eye size={14} />}
                {preview ? 'Hide Preview' : 'Show Preview'}
              </button>
              <button onClick={downloadPDF} disabled={downloading}
                className="btn-primary text-sm py-2 px-4 flex-1 justify-center disabled:opacity-60">
                {downloading ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                Download PDF
              </button>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <button onClick={saveResume} disabled={saving || (!isLoggedIn && !isDemo)}
                className="btn-secondary text-sm py-2 px-4 flex-1 justify-center disabled:opacity-60">
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                {isLoggedIn ? 'Save to account' : isDemo ? 'Save locally' : 'Sign in to save'}
              </button>
              <button onClick={startNewResume}
                className="btn-secondary text-sm py-2 px-4 flex-1 justify-center">
                <Plus size={14} /> New resume
              </button>
            </div>
            {(isLoggedIn || isDemo) && (
              <div className="card p-3 space-y-2">
                <label className="block text-xs font-semibold text-gray-600">
                  {isDemo ? 'Saved on this device' : 'Your saved resumes'}
                </label>
                {loadingResumes ? (
                  <p className="text-xs text-gray-400 flex items-center gap-2"><Loader2 size={12} className="animate-spin" /> Loading…</p>
                ) : savedResumes.length === 0 ? (
                  <p className="text-xs text-gray-400">No saved resumes yet — edit and tap Save.</p>
                ) : (
                  <div className="space-y-1 max-h-36 overflow-y-auto">
                    {savedResumes.map(resume => (
                      <button key={resume.id} type="button" onClick={() => loadResume(resume.id)}
                        className={`w-full flex items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                          resumeId === resume.id ? 'bg-emerald-100 text-emerald-800' : 'hover:bg-gray-50 text-gray-700'
                        }`}>
                        <FolderOpen size={14} className="shrink-0" />
                        <span className="truncate flex-1">{resume.title}</span>
                      </button>
                    ))}
                  </div>
                )}
                <input value={resumeTitle} onChange={e => setResumeTitle(e.target.value)}
                  className="input-field text-sm py-2" placeholder="Resume title" />
              </div>
            )}
          </div>

          {/* Basic Info */}
          <div className="card overflow-hidden">
            <SectionHeader icon={User} title="Basic Info" open={sections.basic} onToggle={() => toggle('basic')} />
            <AnimatePresence>
              {sections.basic && (
                <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }}
                  className="overflow-hidden">
                  <div className="p-4 space-y-3">
                    {[
                      { key: 'name', label: 'Full Name', icon: User },
                      { key: 'title', label: 'Job Title', icon: Briefcase },
                      { key: 'email', label: 'Email', icon: Mail },
                      { key: 'phone', label: 'Phone', icon: Phone },
                      { key: 'location', label: 'Location', icon: MapPin },
                      { key: 'linkedin', label: 'LinkedIn', icon: User },
                    ].map(f => (
                      <div key={f.key}>
                        <label className="block text-xs font-medium text-gray-600 mb-1">{f.label}</label>
                        <input value={data[f.key] || ''} onChange={e => updateField(f.key, e.target.value)}
                          className="input-field text-sm py-2" />
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Summary */}
          <div className="card overflow-hidden">
            <SectionHeader icon={User} title="Summary" open={sections.summary} onToggle={() => toggle('summary')} />
            <AnimatePresence>
              {sections.summary && (
                <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
                  <div className="p-4">
                    <textarea value={data.summary || ''} onChange={e => updateField('summary', e.target.value)}
                      rows={4} className="input-field text-sm resize-none mb-2" />
                    <button onClick={() => aiGenerate('summary')} disabled={!!generating}
                      className="btn-secondary text-xs py-2 w-full justify-center">
                      {generating === 'summary' ? <Loader2 size={12} className="animate-spin" /> : <Wand2 size={12} />}
                      Generate with AI
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Experience */}
          <div className="card overflow-hidden">
            <SectionHeader icon={Briefcase} title="Experience" open={sections.experience} onToggle={() => toggle('experience')} />
            <AnimatePresence>
              {sections.experience && (
                <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
                  <div className="p-4 space-y-4">
                    {data.experience.map((exp, i) => (
                      <div key={i} className="p-3 bg-gray-50 rounded-xl border border-gray-100 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-gray-500">Position {i + 1}</span>
                          <button onClick={() => removeExp(i)} className="text-red-300 hover:text-red-500 transition-colors">
                            <Trash2 size={13} />
                          </button>
                        </div>
                        {[
                          { key: 'role', placeholder: 'Job Title' },
                          { key: 'company', placeholder: 'Company Name' },
                          { key: 'period', placeholder: '2022 – Present' },
                        ].map(f => (
                          <input key={f.key} value={exp[f.key] || ''} onChange={e => updateExp(i, f.key, e.target.value)}
                            placeholder={f.placeholder} className="input-field text-xs py-2" />
                        ))}
                        <textarea value={(exp.points || []).join('\n')}
                          onChange={e => updateExp(i, 'points', e.target.value.split('\n').filter(Boolean))}
                          rows={3} placeholder="Bullet points (one per line)" className="input-field text-xs py-2 resize-none" />
                      </div>
                    ))}
                    <button onClick={addExp} className="btn-secondary text-xs py-2 w-full justify-center">
                      <Plus size={13} /> Add Experience
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Education */}
          <div className="card overflow-hidden">
            <SectionHeader icon={Award} title="Education" open={sections.education} onToggle={() => toggle('education')} />
            <AnimatePresence>
              {sections.education && (
                <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
                  <div className="p-4 space-y-4">
                    {(data.education || []).map((edu, i) => (
                      <div key={i} className="p-3 bg-gray-50 rounded-xl border border-gray-100 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-gray-500">Education {i + 1}</span>
                          <button onClick={() => removeEdu(i)} className="text-red-300 hover:text-red-500 transition-colors">
                            <Trash2 size={13} />
                          </button>
                        </div>
                        {[
                          { key: 'degree', placeholder: 'B.S. Computer Science' },
                          { key: 'school', placeholder: 'University Name' },
                          { key: 'period', placeholder: '2015 - 2019' },
                          { key: 'gpa', placeholder: '3.8 GPA' },
                        ].map(f => (
                          <input key={f.key} value={edu[f.key] || ''} onChange={e => updateEdu(i, f.key, e.target.value)}
                            placeholder={f.placeholder} className="input-field text-xs py-2" />
                        ))}
                      </div>
                    ))}
                    <button onClick={addEdu} className="btn-secondary text-xs py-2 w-full justify-center">
                      <Plus size={13} /> Add Education
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Skills */}
          <div className="card overflow-hidden">
            <SectionHeader icon={Code} title="Skills" open={sections.skills} onToggle={() => toggle('skills')} />
            <AnimatePresence>
              {sections.skills && (
                <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
                  <div className="p-4">
                    <input value={(data.skills || []).join(', ')}
                      onChange={e => updateField('skills', e.target.value.split(',').map(s => s.trim()).filter(Boolean))}
                      className="input-field text-sm mb-2" placeholder="React, Node.js, Python..." />
                    <p className="text-xs text-gray-400 mb-3">Comma-separated list of skills</p>
                    <button onClick={() => aiGenerate('skills')} disabled={!!generating}
                      className="btn-secondary text-xs py-2 w-full justify-center">
                      {generating === 'skills' ? <Loader2 size={12} className="animate-spin" /> : <Wand2 size={12} />}
                      AI Suggest Skills
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Certifications */}
          <div className="card overflow-hidden">
            <SectionHeader icon={Award} title="Certifications" open={sections.certifications} onToggle={() => toggle('certifications')} />
            <AnimatePresence>
              {sections.certifications && (
                <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
                  <div className="p-4">
                    <textarea
                      value={(data.certifications || []).join('\n')}
                      onChange={e => updateField('certifications', e.target.value.split('\n').map(s => s.trim()).filter(Boolean))}
                      rows={4}
                      placeholder={'AWS Solutions Architect\nGoogle Cloud Professional'}
                      className="input-field text-sm resize-none"
                    />
                    <p className="text-xs text-gray-400 mt-2">One certification per line</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Preview */}
        {preview && (
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
            className="flex-1 xl:overflow-y-auto xl:max-h-[calc(100vh-180px)] scrollbar-thin">
            <ResumePreview data={data} />
          </motion.div>
        )}
      </div>
      </PlanGate>
    </DashboardLayout>
  )
}
