import { Router } from 'express'
import { authenticate } from '../middleware/auth.js'
import { uploadLimiter } from '../middleware/security.js'
import { singleUpload } from '../middleware/upload.js'
import { validateUploadMiddleware } from '../utils/fileValidation.js'
import {
  converterStatus, wordToPdf, pptToPdf, pdfToWord, pdfToPpt, excelToPdf, pdfToExcel,
} from '../controllers/converterController.js'

const router = Router()

router.get('/status', authenticate, converterStatus)
router.post('/word-to-pdf', uploadLimiter, singleUpload, validateUploadMiddleware, authenticate, wordToPdf)
router.post('/ppt-to-pdf', uploadLimiter, singleUpload, validateUploadMiddleware, authenticate, pptToPdf)
router.post('/excel-to-pdf', uploadLimiter, singleUpload, validateUploadMiddleware, authenticate, excelToPdf)
router.post('/pdf-to-word', uploadLimiter, singleUpload, validateUploadMiddleware, authenticate, pdfToWord)
router.post('/pdf-to-ppt', uploadLimiter, singleUpload, validateUploadMiddleware, authenticate, pdfToPpt)
router.post('/pdf-to-excel', uploadLimiter, singleUpload, validateUploadMiddleware, authenticate, pdfToExcel)

export default router
