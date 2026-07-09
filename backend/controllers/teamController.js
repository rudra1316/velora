import { randomBytes } from 'crypto'
import db from '../db/database.js'
import { canUseFeature, getPlanFeatures } from '../utils/planFeatures.js'

function startOfWeekIso() {
  const now = new Date()
  const day = now.getDay()
  const diff = day === 0 ? 6 : day - 1
  const monday = new Date(now)
  monday.setDate(now.getDate() - diff)
  monday.setHours(0, 0, 0, 0)
  return monday.toISOString()
}

// GET /api/team/overview
export async function getTeamOverview(req, res) {
  try {
    const user = await db.users.findById(req.userId)
    const check = canUseFeature(user, 'team_workspace')
    if (!check.allowed) {
      return res.status(403).json({ message: check.message, code: check.code, requiredPlan: check.requiredPlan })
    }

    const prefs = await db.preferences.getByUser(req.userId)
    const docs = await db.documents.listByUser(req.userId, 20)
    const resumes = await db.resumes.listByUser(req.userId)
    const teamSettings = prefs.teamSettings || {
      workspaceName: `${user.name}'s Workspace`,
      members: [{
        email: user.email,
        role: 'owner',
        status: 'active',
        invitedAt: user.createdAt,
      }],
    }

    if (!prefs.teamSettings) {
      await db.preferences.updateTeamSettings(req.userId, teamSettings)
    }

    res.json({
      workspace: teamSettings,
      documentCount: docs.length,
      resumeCount: resumes.length,
      recentDocuments: docs.slice(0, 10),
      memberLimit: 5,
      activeMembers: (teamSettings.members || []).filter(m => m.status === 'active').length,
    })
  } catch (err) {
    res.status(500).json({ message: 'Failed to load team workspace' })
  }
}

// POST /api/team/members/invite
export async function inviteTeamMember(req, res) {
  try {
    const user = await db.users.findById(req.userId)
    const check = canUseFeature(user, 'team_members')
    if (!check.allowed) {
      return res.status(403).json({ message: check.message, code: check.code, requiredPlan: check.requiredPlan })
    }

    const email = String(req.body.email || '').trim().toLowerCase()
    if (!email || !email.includes('@')) {
      return res.status(400).json({ message: 'A valid email address is required' })
    }

    const prefs = await db.preferences.getByUser(req.userId)
    const teamSettings = prefs.teamSettings || {
      workspaceName: `${user.name}'s Workspace`,
      members: [{
        email: user.email,
        role: 'owner',
        status: 'active',
        invitedAt: user.createdAt,
      }],
    }

    const members = teamSettings.members || []
    if (members.length >= 5) {
      return res.status(400).json({ message: 'Team plan supports up to 5 members' })
    }
    if (members.some(m => m.email === email)) {
      return res.status(400).json({ message: 'This member is already in your workspace' })
    }

    members.push({
      email,
      role: 'member',
      status: 'invited',
      invitedAt: new Date().toISOString(),
    })

    const updated = await db.preferences.updateTeamSettings(req.userId, {
      ...teamSettings,
      members,
    })

    res.json({ message: 'Invitation sent', workspace: updated })
  } catch (err) {
    res.status(500).json({ message: 'Failed to invite team member' })
  }
}

// GET /api/team/api-key
export async function getApiKey(req, res) {
  try {
    const user = await db.users.findById(req.userId)
    const check = canUseFeature(user, 'api_access')
    if (!check.allowed) {
      return res.status(403).json({ message: check.message, code: check.code, requiredPlan: check.requiredPlan })
    }

    const prefs = await db.preferences.getByUser(req.userId)
    res.json({
      hasApiKey: Boolean(prefs.apiKey),
      apiKeyPreview: prefs.apiKey ? `${prefs.apiKey.slice(0, 8)}••••••••` : null,
      apiKeyCreatedAt: prefs.apiKeyCreatedAt || null,
    })
  } catch (err) {
    res.status(500).json({ message: 'Failed to load API key' })
  }
}

// POST /api/team/api-key
export async function generateApiKey(req, res) {
  try {
    const user = await db.users.findById(req.userId)
    const check = canUseFeature(user, 'api_access')
    if (!check.allowed) {
      return res.status(403).json({ message: check.message, code: check.code, requiredPlan: check.requiredPlan })
    }

    const apiKey = `vel_${randomBytes(24).toString('hex')}`
    const saved = await db.preferences.setApiKey(req.userId, apiKey)
    res.json({
      message: 'API key generated',
      apiKey,
      apiKeyCreatedAt: saved.apiKeyCreatedAt,
    })
  } catch (err) {
    res.status(500).json({ message: 'Failed to generate API key' })
  }
}

// DELETE /api/team/api-key
export async function revokeApiKey(req, res) {
  try {
    const user = await db.users.findById(req.userId)
    const check = canUseFeature(user, 'api_access')
    if (!check.allowed) {
      return res.status(403).json({ message: check.message, code: check.code, requiredPlan: check.requiredPlan })
    }

    await db.preferences.clearApiKey(req.userId)
    res.json({ message: 'API key revoked' })
  } catch (err) {
    res.status(500).json({ message: 'Failed to revoke API key' })
  }
}

// GET /api/team/analytics
export async function getTeamAnalytics(req, res) {
  try {
    const user = await db.users.findById(req.userId)
    const check = canUseFeature(user, 'analytics')
    if (!check.allowed) {
      return res.status(403).json({ message: check.message, code: check.code, requiredPlan: check.requiredPlan })
    }

    const weekStart = startOfWeekIso()
    const today = new Date().toISOString().slice(0, 10)
    const [
      totalDocs,
      docsToday,
      docsThisWeek,
      aiRequestsTotal,
      aiRequestsWeek,
      storageUsedBytes,
      recentDocs,
    ] = await Promise.all([
      db.documents.countByUser(req.userId),
      db.documents.countTodayByUser(req.userId, today),
      db.documents.countSince(req.userId, weekStart),
      db.chats.countByUser(req.userId),
      db.chats.countSince(req.userId, weekStart, 'user'),
      db.usage.estimateStorageBytes(req.userId),
      db.documents.listByUser(req.userId, 100),
    ])

    const operationBreakdown = {}
    for (const doc of recentDocs) {
      operationBreakdown[doc.operation] = (operationBreakdown[doc.operation] || 0) + 1
    }

    res.json({
      summary: {
        totalDocs,
        docsToday,
        docsThisWeek,
        aiRequestsTotal,
        aiRequestsWeek,
        storageUsedBytes,
        storageLimitBytes: getPlanFeatures('team').storageLimitBytes,
        timeSavedMinutesWeek: (docsThisWeek + aiRequestsWeek) * 15,
      },
      operationBreakdown,
      weeklyTrend: {
        documents: docsThisWeek,
        aiRequests: aiRequestsWeek,
      },
    })
  } catch (err) {
    res.status(500).json({ message: 'Failed to load analytics' })
  }
}
