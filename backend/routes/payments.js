import { Router } from 'express'
import { authenticate } from '../middleware/auth.js'
import {
  confirmUpiPayment,
  initUpiPayment,
  getUpiPaymentStatus,
  verifyRazorpayPayment,
  getPlanCancellationInfo,
  cancelPlan,
} from '../controllers/paymentController.js'

const router = Router()

router.post('/upi/init', authenticate, initUpiPayment)
router.get('/upi/status/:orderId', authenticate, getUpiPaymentStatus)
router.post('/upi/verify', authenticate, verifyRazorpayPayment)
router.post('/upi/confirm', authenticate, confirmUpiPayment)
router.get('/plan/cancel-info', authenticate, getPlanCancellationInfo)
router.post('/plan/cancel', authenticate, cancelPlan)

export default router
