import { getJwtSecret } from '../config/security.js'
import { extractAuthToken } from '../utils/cookies.js'
import jwt from 'jsonwebtoken'

function verifyToken(token) {
  if (!token || token === 'demo-token-123') return null
  try {
    return jwt.verify(token, getJwtSecret())
  } catch (_) {
    return null
  }
}

export function authenticate(req, res, next) {
  const token = extractAuthToken(req)
  const payload = verifyToken(token)

  if (!payload) {
    return res.status(401).json({ message: 'Authentication required' })
  }

  req.userId = payload.userId
  req.userEmail = payload.email
  next()
}

export function optionalAuth(req, res, next) {
  const token = extractAuthToken(req)
  const payload = verifyToken(token)

  if (payload) {
    req.userId = payload.userId
    req.userEmail = payload.email
  }

  next()
}
