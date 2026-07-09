import { Router } from 'express'
import { authenticate } from '../middleware/auth.js'
import {
  getTeamOverview,
  inviteTeamMember,
  getApiKey,
  generateApiKey,
  revokeApiKey,
  getTeamAnalytics,
} from '../controllers/teamController.js'

const router = Router()

router.get('/overview', authenticate, getTeamOverview)
router.post('/members/invite', authenticate, inviteTeamMember)
router.get('/api-key', authenticate, getApiKey)
router.post('/api-key', authenticate, generateApiKey)
router.delete('/api-key', authenticate, revokeApiKey)
router.get('/analytics', authenticate, getTeamAnalytics)

export default router
