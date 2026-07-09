import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { v4 as uuid } from 'uuid'
import db from '../db/database.js'
import { buildPlanPayload } from '../utils/planFeatures.js'
import { createAndSendOtp, verifyOtp } from '../services/otpService.js'
import { sanitizeUserMessage } from '../utils/userMessage.js'
import { getJwtSecret } from '../config/security.js'
import { validateEmail, validatePassword, validateName, validateOtp } from '../middleware/validate.js'
import { setAuthCookie, clearAuthCookie } from '../utils/cookies.js'
import { toPublicUser } from '../services/profilePictureService.js'

const JWT_EXPIRES = '7d'

function issueToken(user) {
  return jwt.sign({ userId: user.id, email: user.email }, getJwtSecret(), { expiresIn: JWT_EXPIRES })
}

function safeUser(user) {
  return toPublicUser(user)
}

// POST /api/auth/send-otp
export async function sendOtp(req, res) {
  try {
    const { email, purpose } = req.body
    const normalizedPurpose = String(purpose || '').toLowerCase()

    if (!['signup', 'forgot_password'].includes(normalizedPurpose)) {
      return res.status(400).json({ message: 'Invalid OTP purpose' })
    }

    const emailCheck = validateEmail(email)
    if (!emailCheck.valid) {
      return res.status(400).json({ message: emailCheck.message })
    }

    const existing = await db.users.findByEmail(emailCheck.value)

    if (normalizedPurpose === 'signup' && existing) {
      return res.status(409).json({ message: 'Email already registered. Please sign in.' })
    }

    if (normalizedPurpose === 'forgot_password' && !existing) {
      return res.status(400).json({ message: 'If an account exists, a reset code will be sent.' })
    }

    const result = await createAndSendOtp(emailCheck.value, normalizedPurpose)
    res.json(result)
  } catch (err) {
    console.error('Send OTP error:', err)
    res.status(err.status || 500).json({ message: sanitizeUserMessage(err.message, 'We could not send the verification code. Please try again.') })
  }
}

// POST /api/auth/signup
export async function signup(req, res) {
  try {
    const { name, email, password, otp } = req.body

    if (!email || !password || !name || !otp) {
      return res.status(400).json({ message: 'Name, email, password and OTP are required' })
    }

    const nameCheck = validateName(name)
    if (!nameCheck.valid) return res.status(400).json({ message: nameCheck.message })

    const emailCheck = validateEmail(email)
    if (!emailCheck.valid) return res.status(400).json({ message: emailCheck.message })

    const passwordCheck = validatePassword(password)
    if (!passwordCheck.valid) return res.status(400).json({ message: passwordCheck.message })

    const otpCheck = validateOtp(otp)
    if (!otpCheck.valid) return res.status(400).json({ message: otpCheck.message })

    const existing = await db.users.findByEmail(emailCheck.value)
    if (existing) {
      return res.status(409).json({ message: 'Email already registered' })
    }

    await verifyOtp(emailCheck.value, 'signup', otpCheck.value)

    const hashed = await bcrypt.hash(passwordCheck.value, 12)
    const user = {
      id: uuid(),
      name: nameCheck.value,
      email: emailCheck.value,
      password: hashed,
      createdAt: new Date().toISOString(),
      plan: 'free',
      docsProcessed: 0,
    }

    const savedUser = await db.users.create(user)
    const token = issueToken(savedUser)
    setAuthCookie(res, token)

    res.status(201).json({ message: 'Account created!', user: safeUser(savedUser) })
  } catch (err) {
    console.error('Signup error:', err)
    res.status(err.status || 500).json({ message: sanitizeUserMessage(err.message, 'We could not create your account. Please try again.') })
  }
}

// POST /api/auth/login
export async function login(req, res) {
  try {
    const { email, password } = req.body

    const emailCheck = validateEmail(email)
    if (!emailCheck.valid) {
      return res.status(400).json({ message: emailCheck.message })
    }
    if (!password) {
      return res.status(400).json({ message: 'Email and password are required' })
    }

    const user = await db.users.findByEmail(emailCheck.value)
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' })
    }

    const valid = await bcrypt.compare(password, user.password)
    if (!valid) {
      return res.status(401).json({ message: 'Invalid email or password' })
    }

    const token = issueToken(user)
    setAuthCookie(res, token)
    res.json({ message: 'Login successful!', user: safeUser(user) })
  } catch (err) {
    console.error('Login error:', err)
    res.status(500).json({ message: 'Server error during login' })
  }
}

// POST /api/auth/forgot-password/reset
export async function resetPassword(req, res) {
  try {
    const { email, otp, newPassword } = req.body

    if (!email || !otp || !newPassword) {
      return res.status(400).json({ message: 'Email, OTP and new password are required' })
    }

    const emailCheck = validateEmail(email)
    if (!emailCheck.valid) return res.status(400).json({ message: emailCheck.message })

    const passwordCheck = validatePassword(newPassword, 'New password')
    if (!passwordCheck.valid) return res.status(400).json({ message: passwordCheck.message })

    const otpCheck = validateOtp(otp)
    if (!otpCheck.valid) return res.status(400).json({ message: otpCheck.message })

    const user = await db.users.findByEmail(emailCheck.value)
    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired reset request' })
    }

    await verifyOtp(emailCheck.value, 'forgot_password', otpCheck.value)

    const hashed = await bcrypt.hash(passwordCheck.value, 12)
    await db.users.updatePassword(user.id, hashed, new Date().toISOString())
    const updatedUser = await db.users.findById(user.id)

    res.json({ message: 'Password reset successful! You can now sign in.' , user: safeUser(updatedUser) })
  } catch (err) {
    console.error('Reset password error:', err)
    res.status(err.status || 500).json({ message: sanitizeUserMessage(err.message, 'We could not reset your password. Please try again.') })
  }
}

// GET /api/auth/me
export async function getMe(req, res) {
  try {
    const user = await db.users.findById(req.userId)
    if (!user) return res.status(404).json({ message: 'User not found' })
    res.json({
      user: safeUser(user),
      planInfo: buildPlanPayload(user),
    })
  } catch (err) {
    res.status(500).json({ message: 'Server error' })
  }
}

// POST /api/auth/logout
export function logout(_req, res) {
  clearAuthCookie(res)
  res.json({ message: 'Logged out successfully' })
}
