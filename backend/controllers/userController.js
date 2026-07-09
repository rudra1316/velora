import db from '../db/database.js'
import {
  isDataUrl,
  validateProfilePictureDataUrl,
  clearProfilePictureFiles,
  toPublicUser,
  PROFILE_IMAGE_MAX_BYTES,
  PROFILE_IMAGE_SIZE_ERROR,
} from '../services/profilePictureService.js'
import { sanitizeUserMessage } from '../utils/userMessage.js'
import {
  buildPlanPayload,
  getPlanFeatures,
} from '../utils/planFeatures.js'

const OPERATION_LABELS = {
  merge: 'Merged PDFs',
  split: 'Split PDF',
  compress: 'Compressed PDF',
  watermark: 'Added watermark',
  rotate: 'Rotated PDF',
  pagenumbers: 'Added page numbers',
  sign: 'Signed PDF',
  unlock: 'Unlocked PDF',
  protect: 'Protected PDF',
  redact: 'Redacted PDF',
  compare: 'Compared PDFs',
  reorder: 'Reordered PDF pages',
  delete: 'Deleted PDF pages',
  'pdf-edit': 'Edited PDF',
  'word-to-pdf': 'Converted Word to PDF',
  'pdf-to-word': 'Converted PDF to Word',
  'excel-to-pdf': 'Converted Excel to PDF',
  'ppt-to-pdf': 'Converted PowerPoint to PDF',
  'image-to-pdf': 'Converted image to PDF',
  img2pdf: 'Converted image to PDF',
  imgs2pdf: 'Combined images to PDF',
  txt2pdf: 'Converted text to PDF',
  csv2pdf: 'Converted CSV to PDF',
  html2pdf: 'Converted HTML to PDF',
  pdf2txt: 'Converted PDF to text',
  pdf2jpg: 'Converted PDF to JPG',
  pdf2png: 'Converted PDF to PNG',
  pdf2word: 'Converted PDF to Word',
  pdf2ppt: 'Converted PDF to PowerPoint',
  pdf2excel: 'Converted PDF to Excel',
  'resume-save': 'Saved resume',
  'resume-download': 'Downloaded resume PDF',
}

function startOfWeekIso() {
  const now = new Date()
  const day = now.getDay()
  const diff = day === 0 ? 6 : day - 1
  const monday = new Date(now)
  monday.setDate(now.getDate() - diff)
  monday.setHours(0, 0, 0, 0)
  return monday.toISOString()
}

// GET /api/user/stats
export async function getUserStats(req, res) {
  try {
    const user = await db.users.findById(req.userId)
    if (!user) return res.status(404).json({ message: 'User not found' })

    const today = new Date().toISOString().slice(0, 10)
    const weekStart = startOfWeekIso()

    const [
      totalDocs,
      docsToday,
      docsThisWeek,
      aiRequestsTotal,
      aiRequestsToday,
      aiRequestsWeek,
      recentDocs,
      storageUsedBytes,
    ] = await Promise.all([
      db.documents.countByUser(req.userId),
      db.documents.countTodayByUser(req.userId, today),
      db.documents.countSince(req.userId, weekStart),
      db.chats.countByUser(req.userId),
      db.chats.countTodayByUser(req.userId, today),
      db.chats.countSince(req.userId, weekStart, 'user'),
      db.documents.listByUser(req.userId, 10),
      db.usage.estimateStorageBytes(req.userId),
    ])

    const storageLimitBytes = getPlanFeatures().storageLimitBytes
    const timeSavedMinutesWeek = (docsThisWeek + aiRequestsWeek) * 15

    const recentActivity = recentDocs.map(doc => ({
      id: doc.id,
      action: OPERATION_LABELS[doc.operation] || `${doc.operation} completed`,
      operation: doc.operation,
      fileCount: doc.fileCount,
      createdAt: doc.createdAt,
    }))

    res.json({
      stats: {
        totalDocs,
        docsToday,
        docsThisWeek,
        aiRequestsTotal,
        aiRequestsToday,
        aiRequestsWeek,
        timeSavedMinutesWeek,
        storageUsedBytes,
        storageLimitBytes,
        totalResumes: await db.resumes.countByUser(req.userId),
        joinedAt: user.createdAt,
        plan: 'free',
        rawPlan: user.plan || 'free',
        isPlanActive: false,
      },
      recentActivity,
      recentDocs,
    })
  } catch (err) {
    console.error('Stats error:', err)
    res.status(500).json({ message: 'Failed to fetch stats' })
  }
}

// PUT /api/user/profile
export async function updateProfile(req, res) {
  try {
    const { name, profilePicture } = req.body
    const user = await db.users.findById(req.userId)
    if (!user) return res.status(404).json({ message: 'User not found' })

    const cleanName = String(name || user.name || '').trim()
    if (!cleanName) {
      return res.status(400).json({ message: 'Name is required' })
    }

    let storedProfilePicture = user.profilePicture

    if (profilePicture === null || profilePicture === '') {
      clearProfilePictureFiles(req.userId)
      storedProfilePicture = null
    } else if (profilePicture !== undefined) {
      if (!isDataUrl(profilePicture)) {
        return res.status(400).json({ message: 'Profile picture must be an image' })
      }

      if (String(profilePicture).length > Math.ceil(PROFILE_IMAGE_MAX_BYTES * 1.4)) {
        return res.status(400).json({ message: PROFILE_IMAGE_SIZE_ERROR })
      }

      try {
        storedProfilePicture = validateProfilePictureDataUrl(profilePicture)
      } catch (validationErr) {
        const message = validationErr.message === 'Invalid image data'
          ? 'Profile picture must be an image'
          : validationErr.message
        return res.status(400).json({ message })
      }
    }

    const updatedUser = await db.users.updateProfile(req.userId, {
      name: cleanName,
      profilePicture: storedProfilePicture,
    }, new Date().toISOString())

    res.json({ message: 'Profile updated!', user: toPublicUser(updatedUser) })
  } catch (err) {
    console.error('Profile update error:', err)
    res.status(500).json({ message: sanitizeUserMessage(err.message, 'We could not update your profile. Please try again.') })
  }
}

// GET /api/user/signature
export async function getPersonalSignature(req, res) {
  try {
    const data = await db.signatures.getByUser(req.userId)
    res.json({ signature: data })
  } catch (err) {
    res.status(500).json({ message: 'Failed to load signature' })
  }
}

// PUT /api/user/signature
export async function savePersonalSignature(req, res) {
  try {
    const { signature } = req.body
    if (!signature || typeof signature !== 'object') {
      return res.status(400).json({ message: 'Signature data is required' })
    }
    await db.signatures.upsert(req.userId, signature)
    res.json({ message: 'Personal signature saved', signature })
  } catch (err) {
    res.status(500).json({ message: 'Failed to save signature' })
  }
}

// DELETE /api/user/signature
export async function deletePersonalSignature(req, res) {
  try {
    await db.signatures.deleteByUser(req.userId)
    res.json({ message: 'Personal signature removed' })
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete signature' })
  }
}

// GET /api/user/preferences
export async function getUserPreferences(req, res) {
  try {
    const prefs = await db.preferences.getByUser(req.userId)
    res.json({
      pendingUpiPlan: prefs.pendingUpiPlan || null,
      updatedAt: prefs.updatedAt || null,
    })
  } catch (err) {
    res.status(500).json({ message: 'Failed to load preferences' })
  }
}

// PUT /api/user/preferences/pending-checkout
export async function savePendingCheckout(req, res) {
  try {
    const { plan, amount, orderId, createdAt, billingInterval } = req.body
    if (!plan || !orderId) {
      return res.status(400).json({ message: 'Plan and order reference are required' })
    }
    const pendingUpiPlan = {
      plan,
      amount: amount ?? null,
      billingInterval: billingInterval || 'monthly',
      orderId,
      createdAt: createdAt || new Date().toISOString(),
    }
    await db.preferences.setPendingUpiPlan(req.userId, pendingUpiPlan)
    res.json({ message: 'Pending checkout saved', pendingUpiPlan })
  } catch (err) {
    res.status(500).json({ message: 'Failed to save pending checkout' })
  }
}

// DELETE /api/user/preferences/pending-checkout
export async function clearPendingCheckout(req, res) {
  try {
    await db.preferences.clearPendingUpiPlan(req.userId)
    res.json({ message: 'Pending checkout cleared' })
  } catch (err) {
    res.status(500).json({ message: 'Failed to clear pending checkout' })
  }
}

// GET /api/user/plan
export async function getUserPlan(req, res) {
  try {
    const user = await db.users.findById(req.userId)
    if (!user) return res.status(404).json({ message: 'User not found' })

    const today = new Date().toISOString().slice(0, 10)
    const docsToday = await db.documents.countTodayByUser(req.userId, today)
    const storageUsedBytes = await db.usage.estimateStorageBytes(req.userId)

    res.json({
      ...buildPlanPayload(user),
      docsToday,
      dailyLimit: null,
      docsRemaining: null,
      storageUsedBytes,
      storageLimitBytes: getPlanFeatures().storageLimitBytes,
    })
  } catch (err) {
    res.status(500).json({ message: 'Failed to load plan details' })
  }
}

// POST /api/user/validate-action
export async function validateUserAction(req, res) {
  try {
    const user = await db.users.findById(req.userId)
    if (!user) return res.status(404).json({ message: 'User not found' })

    const today = new Date().toISOString().slice(0, 10)
    const docsToday = await db.documents.countTodayByUser(req.userId, today)
    const storageUsedBytes = await db.usage.estimateStorageBytes(req.userId)

    res.json({
      allowed: true,
      effectivePlan: 'free',
      docsToday,
      docsRemaining: null,
      storageUsedBytes,
      storageLimitBytes: getPlanFeatures().storageLimitBytes,
    })
  } catch (err) {
    res.status(500).json({ message: 'Validation failed' })
  }
}
