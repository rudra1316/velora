import { Router } from 'express'
import { authenticate } from '../middleware/auth.js'
import { uploadLimiter } from '../middleware/security.js'
import { singleUpload, multipleUpload } from '../middleware/upload.js'
import { validateUploadMiddleware } from '../utils/fileValidation.js'
import {
  mergePdfs, splitPdf, addWatermark, rotatePdf,
  compressPdf, addPageNumbers, getHistory, logClientActivity,
} from '../controllers/pdfController.js'

const router = Router()

router.post('/merge', uploadLimiter, multipleUpload, validateUploadMiddleware, authenticate, mergePdfs)
router.post('/split', uploadLimiter, singleUpload, validateUploadMiddleware, authenticate, splitPdf)
router.post('/watermark', uploadLimiter, singleUpload, validateUploadMiddleware, authenticate, addWatermark)
router.post('/rotate', uploadLimiter, singleUpload, validateUploadMiddleware, authenticate, rotatePdf)
router.post('/compress', uploadLimiter, singleUpload, validateUploadMiddleware, authenticate, compressPdf)
router.post('/pagenumbers', uploadLimiter, singleUpload, validateUploadMiddleware, authenticate, addPageNumbers)
router.get('/history', authenticate, getHistory)
router.post('/log', authenticate, logClientActivity)

export default router