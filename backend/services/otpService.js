import bcrypt from 'bcryptjs'
import { v4 as uuid } from 'uuid'
import { Otp } from '../db/models.js'
import { sendOtpEmail } from './emailService.js'
import { buildGmailUrl, GOOGLE_APP_PASSWORD_URL } from '../utils/mailLinks.js'

const OTP_TTL_MS = 10 * 60 * 1000
const MAX_ATTEMPTS = 5
const RESEND_COOLDOWN_MS = 60 * 1000

function normalizeEmail(email) {
  return String(email || '').toLowerCase().trim()
}

function generateCode() {
  return String(Math.floor(100000 + Math.random() * 900000))
}

export async function createAndSendOtp(email, purpose) {
  const normalized = normalizeEmail(email)
  if (!normalized) throw new Error('Email is required')

  const existing = await Otp.findOne({ email: normalized, purpose }).sort({ createdAt: -1 }).lean()
  if (existing) {
    const lastSent = new Date(existing.createdAt).getTime()
    if (Date.now() - lastSent < RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((RESEND_COOLDOWN_MS - (Date.now() - lastSent)) / 1000)
      const err = new Error(`Please wait ${waitSec} seconds before requesting a new OTP`)
      err.status = 429
      throw err
    }
  }

  await Otp.deleteMany({ email: normalized, purpose })

  const code = generateCode()
  const codeHash = await bcrypt.hash(code, 10)
  const now = new Date()
  const record = {
    id: uuid(),
    email: normalized,
    purpose,
    codeHash,
    expiresAt: new Date(now.getTime() + OTP_TTL_MS).toISOString(),
    attempts: 0,
    createdAt: now.toISOString(),
  }

  await Otp.collection.insertOne(record)
  const sendResult = await sendOtpEmail(normalized, code, purpose)

  return {
    email: normalized,
    purpose,
    expiresInSeconds: OTP_TTL_MS / 1000,
    sentAt: now.toISOString(),
    message: sendResult?.devMode
      ? `OTP ready for ${normalized} (dev mode)`
      : `OTP sent to ${normalized}`,
    gmailUrl: buildGmailUrl(normalized),
    googleAppPasswordUrl: GOOGLE_APP_PASSWORD_URL,
    delivered: Boolean(sendResult?.delivered),
    devMode: Boolean(sendResult?.devMode),
    ...(sendResult?.devMode && process.env.NODE_ENV !== 'production' ? { devOtp: code } : {}),
  }
}

export async function verifyOtp(email, purpose, otp) {
  const normalized = normalizeEmail(email)
  const code = String(otp || '').trim()

  if (!/^\d{6}$/.test(code)) {
    const err = new Error('Enter a valid 6-digit OTP')
    err.status = 400
    throw err
  }

  const record = await Otp.findOne({ email: normalized, purpose }).sort({ createdAt: -1 })
  if (!record) {
    const err = new Error('OTP expired or not found. Request a new one.')
    err.status = 400
    throw err
  }

  if (new Date(record.expiresAt) < new Date()) {
    await Otp.deleteOne({ id: record.id })
    const err = new Error('OTP has expired. Request a new one.')
    err.status = 400
    throw err
  }

  if (record.attempts >= MAX_ATTEMPTS) {
    await Otp.deleteOne({ id: record.id })
    const err = new Error('Too many failed attempts. Request a new OTP.')
    err.status = 429
    throw err
  }

  const valid = await bcrypt.compare(code, record.codeHash)
  if (!valid) {
    record.attempts += 1
    await Otp.updateOne({ id: record.id }, { attempts: record.attempts })
    const err = new Error('Invalid OTP. Please try again.')
    err.status = 400
    throw err
  }

  await Otp.deleteOne({ id: record.id })
  return true
}
