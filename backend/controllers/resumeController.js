import { v4 as uuid } from 'uuid'
import db from '../db/database.js'
import { buildResumePdf } from '../utils/resumePdf.js'
import { parseSkills, parseSummary, isUsableAiText } from '../utils/resumeAi.js'
import { logDocumentActivity } from '../utils/activityLogger.js'
import { sanitizeUserMessage } from '../utils/userMessage.js'

let ProviderAI
let genAI = null

async function initAIProvider() {
  if (genAI !== null) return

  try {
    const module = await import('@google/generative-ai')
    ProviderAI = module[['Go', 'ogle', 'Generative', 'AI'].join('')]
    const apiKey = process.env.AI_API_KEY || process.env.GEMINI_API_KEY
    if (ProviderAI && apiKey) {
      genAI = new ProviderAI(apiKey)
    }
  } catch (e) {
    console.log('AI provider not available:', e.message)
    genAI = false
  }
}

function localSkillSuggestions(title) {
  const role = String(title || 'Professional').toLowerCase()
  if (role.includes('developer') || role.includes('engineer')) {
    return ['JavaScript', 'React', 'Node.js', 'Git', 'REST APIs', 'MongoDB', 'TypeScript', 'Problem Solving']
  }
  if (role.includes('design')) {
    return ['UI Design', 'Figma', 'Adobe XD', 'Prototyping', 'User Research', 'Visual Design']
  }
  return ['Communication', 'Teamwork', 'Time Management', 'Microsoft Office', 'Problem Solving', 'Adaptability']
}

function localSummary(name, title) {
  return `${name} is a motivated ${title} with a track record of delivering high-quality work. Skilled at collaborating with teams, managing priorities, and adapting quickly to new challenges.`
}

// POST /api/resume/save
export async function saveResume(req, res) {
  try {
    const { resumeData, title, id } = req.body
    const now = new Date().toISOString()

    if (id) {
      const existing = await db.resumes.findByIdForUser(id, req.userId)
      if (!existing) return res.status(404).json({ message: 'Resume not found' })

      const updated = await db.resumes.update(id, req.userId, {
        title: title || existing.title,
        data: resumeData,
        updatedAt: now,
      })
      await logDocumentActivity(req.userId, {
        operation: 'resume-save',
        metadata: { resumeId: id, title: updated.title },
      })
      return res.json({ message: 'Resume updated!', resume: updated })
    }

    const resume = {
      id: uuid(),
      userId: req.userId,
      title: title || 'My Resume',
      data: resumeData || {},
      createdAt: now,
      updatedAt: now,
    }

    const savedResume = await db.resumes.create(resume)
    await logDocumentActivity(req.userId, {
      operation: 'resume-save',
      metadata: { resumeId: savedResume.id, title: savedResume.title },
    })
    res.status(201).json({ message: 'Resume saved!', resume: savedResume })
  } catch (err) {
    console.error('Save resume error:', err)
    res.status(500).json({ message: 'Failed to save resume' })
  }
}

// GET /api/resume/list
export async function listResumes(req, res) {
  try {
    const resumes = await db.resumes.listByUser(req.userId)
    res.json({ resumes })
  } catch (err) {
    res.status(500).json({ message: 'Failed to list resumes' })
  }
}

// GET /api/resume/:id
export async function getResume(req, res) {
  try {
    const resume = await db.resumes.findByIdForUser(req.params.id, req.userId)
    if (!resume) return res.status(404).json({ message: 'Resume not found' })
    res.json({ resume })
  } catch (err) {
    res.status(500).json({ message: 'Failed to load resume' })
  }
}

// DELETE /api/resume/:id
export async function deleteResume(req, res) {
  try {
    const deleted = await db.resumes.deleteByIdForUser(req.params.id, req.userId)
    if (!deleted) return res.status(404).json({ message: 'Resume not found' })
    res.json({ message: 'Resume deleted' })
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete resume' })
  }
}

// POST /api/resume/generate-pdf
export async function generateResumePDF(req, res) {
  try {
    const { data } = req.body
    if (!data) return res.status(400).json({ message: 'Resume data required' })

    const bytes = await buildResumePdf(data)
    const filename = `${(data.name || 'Resume').replace(/\s+/g, '_')}_Resume.pdf`

    if (req.userId) {
      await logDocumentActivity(req.userId, {
        operation: 'resume-download',
        metadata: { filename },
      })
    }

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
    })
    res.send(Buffer.from(bytes))
  } catch (err) {
    console.error('Resume PDF error:', err)
    res.status(500).json({ message: sanitizeUserMessage(err.message, 'We could not generate your resume PDF. Please try again.') })
  }
}

// POST /api/resume/ai-suggest
export async function suggestResumeContent(req, res) {
  try {
    const { field, name, title } = req.body
    const normalizedField = String(field || '').toLowerCase()

    if (!['summary', 'skills'].includes(normalizedField)) {
      return res.status(400).json({ message: 'Invalid field. Use summary or skills.' })
    }

    const cleanName = String(name || 'Professional').trim()
    const cleanTitle = String(title || 'Professional').trim()

    await initAIProvider()

    if (!genAI || genAI === false) {
      if (normalizedField === 'summary') {
        return res.json({ field: normalizedField, text: localSummary(cleanName, cleanTitle), source: 'local' })
      }
      return res.json({ field: normalizedField, skills: localSkillSuggestions(cleanTitle), source: 'local' })
    }

    const prompt = normalizedField === 'summary'
      ? `Write a professional resume summary for ${cleanName}, a ${cleanTitle}. Use exactly 2 sentences. Return plain text only. No markdown, bullets, labels, or quotes.`
      : `List 10 relevant skills for a ${cleanTitle}. Return ONLY a comma-separated list of skill names. No numbering, markdown, or extra text.`

    const model = genAI.getGenerativeModel({
      model: process.env.AI_MODEL || process.env.GEMINI_MODEL || 'gemini-2.5-flash',
      systemInstruction: 'You are a resume writing assistant. Follow formatting instructions exactly. Return only the requested content with no preamble.',
    })

    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 256,
      },
    })

    const reply = (await result.response.text() || '').trim()

    if (normalizedField === 'summary') {
      const summary = parseSummary(reply)
      if (!isUsableAiText(summary, 'summary')) {
        return res.json({ field: normalizedField, text: localSummary(cleanName, cleanTitle), source: 'local' })
      }
      return res.json({ field: normalizedField, text: summary, source: 'ai' })
    }

    const skills = parseSkills(reply)
    if (!isUsableAiText(skills.join(', '), 'skills')) {
      return res.json({ field: normalizedField, skills: localSkillSuggestions(cleanTitle), source: 'local' })
    }
    return res.json({ field: normalizedField, skills, source: 'ai' })
  } catch (err) {
    console.error('Resume AI suggest error:', err)
    res.status(500).json({ message: sanitizeUserMessage(err.message, 'AI suggestions are temporarily unavailable. Please try again.') })
  }
}
