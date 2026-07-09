import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { initDB } from './db/database.js'
import { validateSecurityConfig } from './config/security.js'
import {
  securityHeaders,
  globalLimiter,
  sanitizeInput,
  preventParamPollution,
} from './middleware/security.js'
import authRoutes from './routes/auth.js'
import userRoutes from './routes/user.js'
import pdfRoutes from './routes/pdf.js'
import resumeRoutes from './routes/resume.js'
import paymentRoutes from './routes/payments.js'
import converterRoutes from './routes/converter.js'
import aiRoutes from './routes/ai.js'
import teamRoutes from './routes/team.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const securityConfig = validateSecurityConfig()
const app = express()
const PORT = process.env.PORT || 5000
const isProduction = securityConfig.isProduction

if (isProduction) {
  app.set('trust proxy', 1)
}

const defaultOrigins = [
  'http://localhost:3000',
  'http://localhost:4173',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:4173',
]

function isAllowedOrigin(origin) {
  if (!origin) return !isProduction
  if (defaultOrigins.includes(origin)) return true
  if (!isProduction && /^https:\/\/[\w-]+\.trycloudflare\.com$/.test(origin)) return true
  const extra = String(process.env.CORS_ORIGIN || '')
    .split(',')
    .map(value => value.trim())
    .filter(Boolean)
  return extra.includes(origin)
}

app.disable('x-powered-by')
app.use(securityHeaders)
app.use(cookieParser())
app.use(globalLimiter)
app.use(cors({
  origin(origin, callback) {
    if (isAllowedOrigin(origin)) {
      callback(null, true)
    } else {
      callback(new Error('Not allowed by CORS'))
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}))
app.use(express.json({ limit: '15mb' }))
app.use(express.urlencoded({ extended: false, limit: '15mb' }))
app.use(sanitizeInput)
app.use(preventParamPollution)

app.use('/uploads', express.static(join(__dirname, 'uploads'), {
  dotfiles: 'deny',
  index: false,
  setHeaders(res) {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cache-Control', 'public, max-age=86400')
  },
}))

app.use('/api/auth', authRoutes)
app.use('/api/user', userRoutes)
app.use('/api/pdf', pdfRoutes)
app.use('/api/resume', resumeRoutes)
app.use('/api/payments', paymentRoutes)
app.use('/api/convert', converterRoutes)
app.use('/api/ai', aiRoutes)
app.use('/api/team', teamRoutes)

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'velora-api' })
})

app.use((err, _req, res, next) => {
  if (!err) return next()
  if (err.type === 'entity.too.large' || err.status === 413) {
    return res.status(413).json({ message: 'Please upload an image less than 1 MB.' })
  }
  if (err.message === 'Not allowed by CORS') {
    return res.status(403).json({ message: 'Origin not allowed' })
  }
  if (err.name === 'MulterError' || /File type/.test(err.message || '')) {
    return res.status(400).json({ message: err.message })
  }
  console.error('Unhandled error:', err)
  return res.status(500).json({
    message: isProduction ? 'Internal server error' : (err.message || 'Internal server error'),
  })
})

async function start() {
  await initDB()
  const server = app.listen(PORT, securityConfig.bindHost, () => {
    console.log(`
╔══════════════════════════════════════╗
║  🌿 Velora API Server               ║
║  http://localhost:${PORT}               ║
║  Environment: ${process.env.NODE_ENV || 'development'}           ║
╚══════════════════════════════════════╝
    `)
  })
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`Port ${PORT} is already in use. Stop the other process or set PORT in .env.`)
      console.error('Windows: netstat -ano | findstr :5000  then  taskkill /PID <pid> /F')
    } else {
      console.error('Server failed to start:', err.message)
    }
    process.exit(1)
  })
}

start().catch(err => {
  console.error('Failed to initialize:', err.message)
  process.exit(1)
})
