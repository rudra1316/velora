import mongoose from 'mongoose'

const userSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, required: true },
  createdAt: { type: String, required: true },
  updatedAt: String,
  plan: { type: String, default: 'free' },
  docsProcessed: { type: Number, default: 0 },
  planStatus: String,
  planStartedAt: String,
  planExpiresAt: String,
  planBillingInterval: String,
  profilePicture: String,
  accountBalance: { type: Number, default: 0 },
}, { _id: false, versionKey: false })

const documentSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true, index: true },
  operation: { type: String, required: true },
  fileCount: Number,
  metadata: mongoose.Schema.Types.Mixed,
  createdAt: { type: String, required: true, index: true },
}, { _id: false, versionKey: false })

const paymentSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true, index: true },
  plan: { type: String, required: true },
  amount: { type: Number, required: true },
  currency: { type: String, required: true },
  method: { type: String, required: true },
  orderRef: { type: String, index: true },
  gatewayOrderId: { type: String, index: true },
  gatewayPaymentId: String,
  transactionRef: { type: String, required: true, unique: true },
  status: { type: String, required: true },
  billingInterval: String,
  createdAt: { type: String, required: true },
  confirmedAt: String,
}, { _id: false, versionKey: false })

paymentSchema.index({ userId: 1, orderRef: 1 })

const resumeSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true, index: true },
  title: { type: String, required: true },
  data: { type: mongoose.Schema.Types.Mixed, default: {} },
  createdAt: { type: String, required: true },
  updatedAt: { type: String, required: true },
}, { _id: false, versionKey: false })

const chatSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, index: true },
  role: String,
  text: String,
  createdAt: { type: String, required: true },
  metadata: mongoose.Schema.Types.Mixed,
}, { _id: false, versionKey: false })

const otpSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  email: { type: String, required: true, lowercase: true, index: true },
  purpose: { type: String, required: true, enum: ['signup', 'forgot_password'] },
  codeHash: { type: String, required: true },
  expiresAt: { type: String, required: true },
  attempts: { type: Number, default: 0 },
  createdAt: { type: String, required: true },
}, { _id: false, versionKey: false })

otpSchema.index({ email: 1, purpose: 1 })

const userSignatureSchema = new mongoose.Schema({
  userId: { type: String, required: true, unique: true, index: true },
  data: { type: mongoose.Schema.Types.Mixed, default: {} },
  updatedAt: { type: String, required: true },
}, { _id: false, versionKey: false })

const userPreferenceSchema = new mongoose.Schema({
  userId: { type: String, required: true, unique: true, index: true },
  pendingUpiPlan: mongoose.Schema.Types.Mixed,
  apiKey: String,
  apiKeyCreatedAt: String,
  teamSettings: {
    workspaceName: String,
    members: [{
      email: String,
      role: String,
      status: String,
      invitedAt: String,
    }],
  },
  updatedAt: { type: String, required: true },
}, { _id: false, versionKey: false })

export const User = mongoose.model('User', userSchema)
export const Document = mongoose.model('Document', documentSchema)
export const Payment = mongoose.model('Payment', paymentSchema)
export const Resume = mongoose.model('Resume', resumeSchema)
export const ChatHistory = mongoose.model('ChatHistory', chatSchema)
export const Otp = mongoose.model('Otp', otpSchema)
export const UserSignature = mongoose.model('UserSignature', userSignatureSchema)
export const UserPreference = mongoose.model('UserPreference', userPreferenceSchema)
