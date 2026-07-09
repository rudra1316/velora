import { v4 as uuid } from 'uuid'
import db from '../db/database.js'
import { sanitizeUserMessage } from '../utils/userMessage.js'
import { validateMessagesArray } from '../middleware/validate.js'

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

const demoResponses = {
  summarize: 'This is a demo response. To use the full AI features, please configure your AI API key in the server environment variables.',
  'cover letter': 'Demo mode active - configure your AI API key to enable real AI responses.',
  interview: 'Please set up a valid AI API key to receive personalized interview questions.',
  resume: 'Add your AI API key to get ATS-friendly resume tips.',
  default: 'Demo mode: The AI Assistant is running in demo mode without an active API key. Please configure your AI API key to enable full functionality.',
}

function getDemoResponse(messages) {
  const lastMessage = messages[messages.length - 1]?.text?.toLowerCase() || ''
  for (const [key, response] of Object.entries(demoResponses)) {
    if (key !== 'default' && lastMessage.includes(key)) {
      return response
    }
  }
  return demoResponses.default
}

const WELCOME_MESSAGE = {
  role: 'bot',
  text: 'Hi! I\'m your personal DocFlow AI assistant. How can I help you with your documents today?',
}

async function persistExchange(userId, userText, botText) {
  if (!userId) return
  const now = new Date().toISOString()
  await db.chats.addMessage({
    id: uuid(),
    userId,
    role: 'user',
    text: userText,
    createdAt: now,
  })
  await db.chats.addMessage({
    id: uuid(),
    userId,
    role: 'bot',
    text: botText,
    createdAt: new Date().toISOString(),
  })
}

export async function chatWithAI(req, res) {
  try {
    await initAIProvider()

    const { messages: rawMessages } = req.body
    const messageCheck = validateMessagesArray(rawMessages)
    if (!messageCheck.valid) {
      return res.status(400).json({ error: messageCheck.message })
    }
    const messages = messageCheck.value

    const lastUserMessage = [...messages].reverse().find(m => m.role === 'user')
    const userText = lastUserMessage?.text || ''

    if (!genAI || genAI === false) {
      const demoReply = getDemoResponse(messages)
      await persistExchange(req.userId, userText, demoReply)
      return res.status(200).json({ reply: demoReply })
    }

    try {
      const systemInstruction = req.userId
        ? 'You are DocFlow AI, a personal assistant for this user. Help with document management, PDF tools, resume writing, and productivity. Be concise, helpful, and friendly. Format responses with proper spacing. Never reference other users or shared conversations.'
        : 'You are DocFlow AI, a helpful assistant specializing in document management, PDF tools, resume writing, and productivity. Be concise, helpful, and friendly. Format your responses with proper spacing.'

      const model = genAI.getGenerativeModel({
        model: process.env.AI_MODEL || process.env.GEMINI_MODEL || 'gemini-2.5-flash',
        systemInstruction,
      })

      const contents = messages
        .filter(m => m.role !== 'system')
        .map(m => ({
          role: m.role === 'bot' ? 'model' : 'user',
          parts: [{ text: m.text }],
        }))

      const result = await model.generateContent({
        contents,
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 1024,
        },
      })

      if (!result || !result.response) {
        return res.status(500).json({ error: 'No response from AI service' })
      }

      const response = await result.response
      const reply = response.text()

      if (!reply) {
        return res.status(500).json({ error: 'Empty response from AI service' })
      }

      await persistExchange(req.userId, userText, reply)
      return res.status(200).json({ reply })
    } catch (apiErr) {
      console.error('AI API call error:', apiErr.message)
      if (apiErr.message?.includes('API key')) {
        return res.status(500).json({ error: 'Invalid or expired API key. Please check your AI configuration.' })
      }
      if (apiErr.message?.includes('quota')) {
        return res.status(429).json({ error: 'API quota exceeded. Please try again later.' })
      }
      return res.status(500).json({ error: 'AI service error: ' + apiErr.message })
    }
  } catch (err) {
    console.error('AI Chat error:', err)
    return res.status(500).json({ error: sanitizeUserMessage(err.message, 'Our AI assistant is temporarily unavailable. Please try again.') })
  }
}

export async function getChatHistory(req, res) {
  try {
    const rows = await db.chats.listByUser(req.userId, 200)
    const messages = rows.length
      ? rows.map(row => ({
        role: row.role === 'bot' ? 'bot' : 'user',
        text: row.text,
        time: row.createdAt,
      }))
      : [{ ...WELCOME_MESSAGE, time: new Date().toISOString() }]

    res.json({ messages })
  } catch (err) {
    console.error('Chat history error:', err)
    res.status(500).json({ error: 'Failed to load chat history' })
  }
}

export async function clearChatHistory(req, res) {
  try {
    await db.chats.clearByUser(req.userId)
    res.json({
      messages: [{ ...WELCOME_MESSAGE, time: new Date().toISOString() }],
    })
  } catch (err) {
    console.error('Clear chat error:', err)
    res.status(500).json({ error: 'Failed to clear chat history' })
  }
}
