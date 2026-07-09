import nodemailer from 'nodemailer'
import {
  buildOtpEmailHtml,
  buildOtpEmailText,
  buildOtpSubject,
  getEmailLogoAttachment,
} from '../utils/emailTemplate.js'

let transporter = null

function getSmtpUser() {
  return process.env.SMTP_USER || process.env.GMAIL_USER || ''
}

function getSmtpPass() {
  return process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || ''
}

function getTransporter() {
  if (transporter) return transporter

  const user = getSmtpUser()
  const pass = getSmtpPass()

  if (!user || !pass) {
    throw new Error('Email is not configured. Set SMTP_USER and SMTP_PASS (Gmail App Password) in backend/.env')
  }

  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: { user, pass },
    tls: {
      minVersion: 'TLSv1.2',
    },
  })

  return transporter
}

function buildFromAddress(smtpUser) {
  const configured = String(process.env.SMTP_FROM || '').trim()
  if (configured.includes('<') && configured.includes('@')) {
    const match = configured.match(/<([^>]+)>/)
    if (match?.[1]?.toLowerCase() === smtpUser.toLowerCase()) {
      return configured
    }
  }
  return `"Velora" <${smtpUser}>`
}

export async function sendOtpEmail(to, code, purpose) {
  const smtpUser = getSmtpUser()
  const smtpPass = getSmtpPass()
  const smtpConfigured = smtpUser && smtpPass && !String(smtpUser).includes('your@gmail.com')

  if (!smtpConfigured) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Email is not configured. Set SMTP_USER and SMTP_PASS in backend/.env')
    }
    console.log(`\n[DEV OTP] ${purpose} for ${to}: ${code}\n`)
    return { devMode: true, delivered: false }
  }

  const mailer = getTransporter()
  const from = buildFromAddress(smtpUser)
  const subject = buildOtpSubject(code, purpose)
  const messageId = `<velora-otp-${purpose}-${Date.now()}@${smtpUser.split('@')[1] || 'velora.local'}>`

  const logoAttachment = getEmailLogoAttachment()
  const attachments = logoAttachment && !logoAttachment.filename.endsWith('.svg')
    ? [logoAttachment]
    : []

  await mailer.sendMail({
    from,
    to,
    replyTo: smtpUser,
    subject,
    text: buildOtpEmailText(code, purpose),
    html: buildOtpEmailHtml(code, purpose),
    attachments,
    priority: 'high',
    envelope: {
      from: smtpUser,
      to,
    },
    headers: {
      'Message-ID': messageId,
      'X-Priority': '1',
      'Importance': 'high',
      'X-MSMail-Priority': 'High',
      'X-Auto-Response-Suppress': 'All',
      'X-Entity-Ref-ID': `velora-otp-${purpose}`,
    },
  })

  return { devMode: false, delivered: true }
}

export async function verifyEmailConfig() {
  const mailer = getTransporter()
  await mailer.verify()
}
