import { existsSync, readFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import mongoose from 'mongoose'
import { resolveMongoConnectionUri } from '../scripts/mongoActiveUri.js'
import { User, Document, Payment, Resume, ChatHistory, UserSignature, UserPreference } from './models.js'
import { migrateProfilePicturesToDataUrls } from '../services/profilePictureService.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const oldJsonPath = join(__dirname, 'db.json')
const sqlitePath = process.env.SQLITE_DB_PATH || join(__dirname, 'docflow.sqlite')

function userFromDoc(doc) {
  if (!doc) return null
  const row = doc.toObject ? doc.toObject() : doc
  const planExpiresAt = row.planExpiresAt || null
  const isPlanActive = row.planStatus === 'active'
    && row.plan !== 'free'
    && (!planExpiresAt || new Date(planExpiresAt) > new Date())

  return {
    ...row,
    planStatus: isPlanActive ? 'active' : 'inactive',
    isPlanActive,
  }
}

function resumeFromDoc(doc) {
  if (!doc) return null
  const row = doc.toObject ? doc.toObject() : doc
  return {
    ...row,
    data: row.data || {},
  }
}

/** Mongoose 9 + _id:false — use native insert to avoid "document must have an _id" errors */
async function insertDocument(Model, doc) {
  await Model.collection.insertOne(doc)
  return Model.findOne({ id: doc.id }).lean()
}

async function migrateJsonData() {
  if (!existsSync(oldJsonPath)) return

  const userCount = await User.countDocuments()
  if (userCount > 0) return

  let data
  try {
    data = JSON.parse(readFileSync(oldJsonPath, 'utf8'))
  } catch (err) {
    console.log('JSON migration skipped:', err.message)
    return
  }

  try {
    if (data.users?.length) {
      await User.insertMany(data.users.map(user => ({
        id: user.id,
        name: user.name || '',
        email: String(user.email || '').toLowerCase(),
        password: user.password || '',
        createdAt: user.createdAt || new Date().toISOString(),
        updatedAt: user.updatedAt || null,
        plan: user.plan || 'free',
        docsProcessed: user.docsProcessed || 0,
        planStatus: user.planStatus || null,
        planStartedAt: user.planStartedAt || null,
        planExpiresAt: user.planExpiresAt || null,
        profilePicture: user.profilePicture || null,
        accountBalance: user.accountBalance || 0,
      })), { ordered: false })
    }

    if (data.documents?.length) {
      await Document.insertMany(data.documents.map(doc => ({
        id: doc.id,
        userId: doc.userId,
        operation: doc.operation || 'unknown',
        fileCount: doc.fileCount || null,
        createdAt: doc.createdAt || new Date().toISOString(),
      })), { ordered: false })
    }

    if (data.payments?.length) {
      await Payment.insertMany(data.payments.map(payment => ({
        id: payment.id,
        userId: payment.userId,
        plan: payment.plan || 'pro',
        amount: payment.amount || 0,
        currency: payment.currency || 'INR',
        method: payment.method || 'upi',
        transactionRef: payment.transactionRef || payment.id,
        status: payment.status || 'confirmed',
        createdAt: payment.createdAt || new Date().toISOString(),
      })), { ordered: false })
    }

    if (data.resumes?.length) {
      await Resume.insertMany(data.resumes.map(resume => ({
        id: resume.id,
        userId: resume.userId,
        title: resume.title || 'My Resume',
        data: resume.data || {},
        createdAt: resume.createdAt || new Date().toISOString(),
        updatedAt: resume.updatedAt || resume.createdAt || new Date().toISOString(),
      })), { ordered: false })
    }

    if (data.chat_history?.length) {
      await ChatHistory.insertMany(data.chat_history.map(chat => ({
        id: chat.id,
        userId: chat.userId || null,
        role: chat.role || null,
        text: chat.text || null,
        createdAt: chat.createdAt || new Date().toISOString(),
        metadata: chat.metadata || chat,
      })), { ordered: false })
    }

    console.log('Existing db.json data migrated to MongoDB')
  } catch (err) {
    console.log('JSON migration failed:', err.message)
  }
}

async function migrateSqliteData() {
  if (!existsSync(sqlitePath)) return

  const userCount = await User.countDocuments()
  if (userCount > 0) return

  let sqlite
  try {
    const { DatabaseSync } = await import('node:sqlite')
    sqlite = new DatabaseSync(sqlitePath)
  } catch (err) {
    console.log('SQLite migration skipped:', err.message)
    return
  }

  try {
    const users = sqlite.prepare('SELECT * FROM users').all()
    const documents = sqlite.prepare('SELECT * FROM documents').all()
    const payments = sqlite.prepare('SELECT * FROM payments').all()
    const resumes = sqlite.prepare('SELECT * FROM resumes').all()
    const chats = sqlite.prepare('SELECT * FROM chat_history').all()

    if (!users.length && !documents.length && !payments.length && !resumes.length) return

    if (users.length) {
      await User.insertMany(users, { ordered: false })
    }
    if (documents.length) {
      await Document.insertMany(documents, { ordered: false })
    }
    if (payments.length) {
      await Payment.insertMany(payments, { ordered: false })
    }
    if (resumes.length) {
      await Resume.insertMany(resumes.map(resume => ({
        ...resume,
        data: (() => {
          try { return JSON.parse(resume.data || '{}') } catch (_) { return {} }
        })(),
      })), { ordered: false })
    }
    if (chats.length) {
      await ChatHistory.insertMany(chats.map(chat => ({
        ...chat,
        metadata: (() => {
          try { return JSON.parse(chat.metadata || 'null') } catch (_) { return chat.metadata }
        })(),
      })), { ordered: false })
    }

    console.log('Existing SQLite data migrated to MongoDB')
  } catch (err) {
    console.log('SQLite migration failed:', err.message)
  }
}

async function backfillPlanStartedAt() {
  const users = await User.find({
    planStartedAt: null,
    plan: { $nin: [null, 'free'] },
  })

  for (const user of users) {
    const firstPayment = await Payment.findOne({ userId: user.id }).sort({ createdAt: 1 })
    if (firstPayment) {
      await User.updateOne({ id: user.id }, { planStartedAt: firstPayment.createdAt })
    }
  }
}

const MONGO_CONNECT_OPTIONS = {
  serverSelectionTimeoutMS: 12000,
  connectTimeoutMS: 12000,
}

/** @type {import('mongodb-memory-server').MongoMemoryServer | null} */
let memoryMongoServer = null

async function connectMongoUri(uri) {
  await mongoose.connect(uri, MONGO_CONNECT_OPTIONS)
}

async function startInMemoryMongo() {
  let MongoMemoryServer
  try {
    ({ MongoMemoryServer } = await import('mongodb-memory-server'))
  } catch (_) {
    const error = new Error(
      'MongoDB Atlas is unreachable. Whitelist your IP in Atlas Network Access, ' +
      'install MongoDB locally, or run npm install in backend/ (in-memory fallback).'
    )
    error.code = 'MONGO_DEV_UNAVAILABLE'
    throw error
  }
  memoryMongoServer = await MongoMemoryServer.create()
  const uri = memoryMongoServer.getUri('velora')
  console.warn(
    'Using in-memory MongoDB for development (data is lost when the server stops).\n' +
    'Whitelist your IP in Atlas or install local MongoDB to use persistent data.'
  )
  await connectMongoUri(uri)
  return uri
}

export async function initDB() {
  const configuredUri = resolveMongoConnectionUri()
  const isAtlas = configuredUri.startsWith('mongodb+srv://')
  const isDev = process.env.NODE_ENV !== 'production'
  const maxAttempts = isAtlas ? 3 : 1

  let lastError
  let connectedUri = configuredUri

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      await connectMongoUri(configuredUri)
      lastError = null
      break
    } catch (err) {
      lastError = err
      if (attempt < maxAttempts) {
        console.log(`MongoDB connect attempt ${attempt}/${maxAttempts} failed, retrying...`)
        await new Promise(resolve => setTimeout(resolve, 3000))
      }
    }
  }

  if (lastError && isDev) {
    const fallbackUri = process.env.MONGODB_URI_FALLBACK || 'mongodb://127.0.0.1:27017/velora'
    if (fallbackUri !== configuredUri) {
      try {
        await connectMongoUri(fallbackUri)
        lastError = null
        connectedUri = fallbackUri
      } catch (_) {
        // try in-memory below
      }
    }
    if (lastError) {
      connectedUri = await startInMemoryMongo()
      lastError = null
    }
  }

  if (lastError) throw lastError
  await migrateJsonData()
  await migrateSqliteData()
  await migrateProfilePicturesToDataUrls(User)
  await backfillPlanStartedAt()
  const safeUri = connectedUri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:***@')
  console.log(`MongoDB connected: ${safeUri}`)
}

const db = {
  users: {
    async findByEmail(email) {
      const doc = await User.findOne({ email: String(email).toLowerCase() })
      return userFromDoc(doc)
    },
    async findById(id) {
      const doc = await User.findOne({ id })
      return userFromDoc(doc)
    },
    async create(user) {
      await insertDocument(User, {
        id: user.id,
        name: user.name,
        email: user.email,
        password: user.password,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt || null,
        plan: user.plan || 'free',
        docsProcessed: user.docsProcessed || 0,
        planStatus: user.planStatus || null,
        planStartedAt: user.planStartedAt || null,
        planExpiresAt: user.planExpiresAt || null,
        profilePicture: user.profilePicture || null,
        accountBalance: user.accountBalance || 0,
      })
      return this.findById(user.id)
    },
    async updateProfile(id, profile, updatedAt) {
      await User.updateOne(
        { id },
        {
          name: profile.name,
          profilePicture: profile.profilePicture || null,
          updatedAt,
        }
      )
      return this.findById(id)
    },
    async activatePlan(id, plan, startedAt, expiresAt, updatedAt, billingInterval = 'monthly') {
      const existing = await User.findOne({ id })
      const planStartedAt = existing?.plan === plan && existing?.planStatus === 'active'
        ? (existing.planStartedAt || startedAt)
        : startedAt

      await User.updateOne(
        { id },
        {
          plan,
          planStatus: 'active',
          planStartedAt,
          planExpiresAt: expiresAt,
          planBillingInterval: billingInterval,
          updatedAt,
        }
      )
      return this.findById(id)
    },
    async updatePassword(id, password, updatedAt) {
      await User.updateOne({ id }, { password, updatedAt })
      return this.findById(id)
    },
    async cancelPlan(id, updatedAt) {
      await User.updateOne(
        { id },
        {
          plan: 'free',
          planStatus: 'inactive',
          planStartedAt: null,
          planExpiresAt: null,
          planBillingInterval: null,
          updatedAt,
        }
      )
      return this.findById(id)
    },
    async creditAccount(id, amount, updatedAt) {
      await User.updateOne(
        { id },
        { $inc: { accountBalance: amount }, updatedAt }
      )
      return this.findById(id)
    },
  },
  documents: {
    async create(document) {
      return insertDocument(Document, {
        id: document.id,
        userId: document.userId,
        operation: document.operation,
        fileCount: document.fileCount || null,
        metadata: document.metadata || null,
        createdAt: document.createdAt,
      })
    },
    async listByUser(userId, limit = 50) {
      return Document.find({ userId })
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean()
    },
    async countByUser(userId) {
      return Document.countDocuments({ userId })
    },
    async countTodayByUser(userId, datePrefix) {
      return Document.countDocuments({
        userId,
        createdAt: { $regex: `^${datePrefix}` },
      })
    },
    async countSince(userId, sinceIso) {
      return Document.countDocuments({
        userId,
        createdAt: { $gte: sinceIso },
      })
    },
  },
  resumes: {
    async create(resume) {
      await insertDocument(Resume, {
        id: resume.id,
        userId: resume.userId,
        title: resume.title,
        data: resume.data || {},
        createdAt: resume.createdAt,
        updatedAt: resume.updatedAt,
      })
      return this.findByIdForUser(resume.id, resume.userId)
    },
    async listByUser(userId) {
      const docs = await Resume.find({ userId }).sort({ updatedAt: -1 }).lean()
      return docs.map(resumeFromDoc)
    },
    async findByIdForUser(id, userId) {
      const doc = await Resume.findOne({ id, userId }).lean()
      return resumeFromDoc(doc)
    },
    async deleteByIdForUser(id, userId) {
      const result = await Resume.deleteOne({ id, userId })
      return result.deletedCount > 0
    },
    async countByUser(userId) {
      return Resume.countDocuments({ userId })
    },
    async update(id, userId, updates) {
      await Resume.updateOne(
        { id, userId },
        {
          title: updates.title,
          data: updates.data || {},
          updatedAt: updates.updatedAt,
        }
      )
      return this.findByIdForUser(id, userId)
    },
  },
  signatures: {
    async getByUser(userId) {
      const doc = await UserSignature.findOne({ userId }).lean()
      return doc?.data || null
    },
    async upsert(userId, data) {
      const updatedAt = new Date().toISOString()
      await UserSignature.updateOne(
        { userId },
        { $set: { data, updatedAt } },
        { upsert: true }
      )
      return data
    },
    async deleteByUser(userId) {
      const result = await UserSignature.deleteOne({ userId })
      return result.deletedCount > 0
    },
  },
  preferences: {
    async getByUser(userId) {
      const doc = await UserPreference.findOne({ userId }).lean()
      return doc || { userId, pendingUpiPlan: null, updatedAt: null }
    },
    async setPendingUpiPlan(userId, pendingUpiPlan) {
      const updatedAt = new Date().toISOString()
      await UserPreference.updateOne(
        { userId },
        { $set: { pendingUpiPlan, updatedAt } },
        { upsert: true }
      )
      return pendingUpiPlan
    },
    async clearPendingUpiPlan(userId) {
      const updatedAt = new Date().toISOString()
      await UserPreference.updateOne(
        { userId },
        { $set: { pendingUpiPlan: null, updatedAt } },
        { upsert: true }
      )
    },
    async setApiKey(userId, apiKey) {
      const updatedAt = new Date().toISOString()
      await UserPreference.updateOne(
        { userId },
        { $set: { apiKey, apiKeyCreatedAt: updatedAt, updatedAt } },
        { upsert: true }
      )
      return { apiKey, apiKeyCreatedAt: updatedAt }
    },
    async clearApiKey(userId) {
      const updatedAt = new Date().toISOString()
      await UserPreference.updateOne(
        { userId },
        { $set: { apiKey: null, apiKeyCreatedAt: null, updatedAt } },
        { upsert: true }
      )
    },
    async updateTeamSettings(userId, teamSettings) {
      const updatedAt = new Date().toISOString()
      await UserPreference.updateOne(
        { userId },
        { $set: { teamSettings, updatedAt } },
        { upsert: true }
      )
      return teamSettings
    },
  },
  payments: {
    async findByTransactionRef(transactionRef) {
      if (!transactionRef || String(transactionRef).startsWith('pending:')) return null
      return Payment.findOne({
        transactionRef: { $regex: new RegExp(`^${transactionRef.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
        status: { $nin: ['pending', 'failed'] },
      }).lean()
    },
    async findByOrderRef(orderRef, userId) {
      return Payment.findOne({ orderRef, userId }).sort({ createdAt: -1 }).lean()
    },
    async create(payment) {
      return insertDocument(Payment, {
        id: payment.id,
        userId: payment.userId,
        plan: payment.plan,
        amount: payment.amount,
        currency: payment.currency,
        method: payment.method,
        orderRef: payment.orderRef || null,
        gatewayOrderId: payment.gatewayOrderId || null,
        gatewayPaymentId: payment.gatewayPaymentId || null,
        transactionRef: payment.transactionRef,
        status: payment.status,
        billingInterval: payment.billingInterval || null,
        createdAt: payment.createdAt,
        confirmedAt: payment.confirmedAt || null,
      })
    },
    async confirmPending(orderRef, userId, updates) {
      return Payment.findOneAndUpdate(
        { orderRef, userId, status: 'pending' },
        { $set: updates },
        { returnDocument: 'after' }
      ).lean()
    },
    async findLatestActiveByUser(userId) {
      return Payment.findOne({
        userId,
        status: { $in: ['confirmed', 'renewed'] },
      }).sort({ createdAt: -1 }).lean()
    },
    async markRefunded(paymentId) {
      await Payment.updateOne({ id: paymentId }, { status: 'refunded' })
      return Payment.findOne({ id: paymentId }).lean()
    },
    async createRefundRecord(refund) {
      return insertDocument(Payment, {
        id: refund.id,
        userId: refund.userId,
        plan: refund.plan,
        amount: refund.amount,
        currency: refund.currency,
        method: refund.method,
        transactionRef: refund.transactionRef,
        status: 'refund_credit',
        createdAt: refund.createdAt,
      })
    },
  },
  chats: {
    async addMessage(message) {
      await insertDocument(ChatHistory, {
        id: message.id,
        userId: message.userId,
        role: message.role,
        text: message.text,
        createdAt: message.createdAt,
        metadata: message.metadata || null,
      })
      return message
    },
    async listByUser(userId, limit = 100) {
      return ChatHistory.find({ userId })
        .sort({ createdAt: 1 })
        .limit(limit)
        .lean()
    },
    async clearByUser(userId) {
      const result = await ChatHistory.deleteMany({ userId })
      return result.deletedCount
    },
    async countByUser(userId) {
      return ChatHistory.countDocuments({ userId, role: 'user' })
    },
    async countTodayByUser(userId, datePrefix) {
      return ChatHistory.countDocuments({
        userId,
        role: 'user',
        createdAt: { $regex: `^${datePrefix}` },
      })
    },
    async countSince(userId, sinceIso, role = 'user') {
      const query = { userId, createdAt: { $gte: sinceIso } }
      if (role) query.role = role
      return ChatHistory.countDocuments(query)
    },
  },
  usage: {
    async estimateStorageBytes(userId) {
      const user = await User.findOne({ id: userId }).lean()
      const resumes = await Resume.find({ userId }).lean()
      let bytes = 0
      if (user?.profilePicture) {
        bytes += Math.round(String(user.profilePicture).length * 0.75)
      }
      for (const resume of resumes) {
        bytes += JSON.stringify(resume.data || {}).length
        bytes += String(resume.title || '').length
      }
      const docCount = await Document.countDocuments({ userId })
      bytes += docCount * 512000
      return bytes
    },
    storageLimitBytes(plan = 'free') {
      const limits = { free: 2 * 1024 ** 3, pro: 25 * 1024 ** 3, team: 100 * 1024 ** 3 }
      return limits[plan] || limits.free
    },
  },
}

export default db
