import { Router } from 'express'
import { authenticate } from '../middleware/auth.js'
import { aiLimiter } from '../middleware/security.js'
import {
  saveResume, listResumes, getResume, deleteResume, generateResumePDF, suggestResumeContent,
} from '../controllers/resumeController.js'

const router = Router()

router.post('/save', authenticate, saveResume)
router.get('/list', authenticate, listResumes)
router.get('/:id', authenticate, getResume)
router.delete('/:id', authenticate, deleteResume)
router.post('/generate-pdf', authenticate, generateResumePDF)
router.post('/ai-suggest', authenticate, aiLimiter, suggestResumeContent)

export default router
