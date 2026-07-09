import { Router } from 'express'
import { authenticate } from '../middleware/auth.js'
import {
  getUserStats,
  updateProfile,
  getPersonalSignature,
  savePersonalSignature,
  deletePersonalSignature,
  getUserPreferences,
  savePendingCheckout,
  clearPendingCheckout,
  getUserPlan,
  validateUserAction,
} from '../controllers/userController.js'

const router = Router()

router.get('/stats', authenticate, getUserStats)
router.get('/plan', authenticate, getUserPlan)
router.post('/validate-action', authenticate, validateUserAction)
router.put('/profile', authenticate, updateProfile)
router.get('/signature', authenticate, getPersonalSignature)
router.put('/signature', authenticate, savePersonalSignature)
router.delete('/signature', authenticate, deletePersonalSignature)
router.get('/preferences', authenticate, getUserPreferences)
router.put('/preferences/pending-checkout', authenticate, savePendingCheckout)
router.delete('/preferences/pending-checkout', authenticate, clearPendingCheckout)

export default router