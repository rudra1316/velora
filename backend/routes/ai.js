import { Router } from 'express'
import { authenticate } from '../middleware/auth.js'
import { aiLimiter } from '../middleware/security.js'
import { chatWithAI, getChatHistory, clearChatHistory } from '../controllers/aiController.js'

const router = Router()

router.post('/chat', authenticate, aiLimiter, chatWithAI)
router.get('/history', authenticate, getChatHistory)
router.delete('/history', authenticate, clearChatHistory)

export default router
