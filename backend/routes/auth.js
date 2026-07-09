import { Router } from 'express'
import {
  signup,
  login,
  logout,
  getMe,
  sendOtp,
  resetPassword,
} from '../controllers/authController.js'
import { authenticate } from '../middleware/auth.js'
import { authLimiter, otpLimiter } from '../middleware/security.js'

const router = Router()

router.post('/send-otp', otpLimiter, sendOtp)
router.post('/signup', authLimiter, signup)
router.post('/login', authLimiter, login)
router.post('/logout', logout)
router.post('/forgot-password/reset', authLimiter, resetPassword)
router.get('/me', authenticate, getMe)

export default router
