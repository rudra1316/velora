import db from '../db/database.js'
import { canUseFeature } from '../utils/planFeatures.js'

export async function attachUserPlan(req, res, next) {
  try {
    const user = await db.users.findById(req.userId)
    if (!user) return res.status(404).json({ message: 'User not found' })
    req.planUser = user
    next()
  } catch (err) {
    next(err)
  }
}

export function requireFeature(feature) {
  return async (req, res, next) => {
    try {
      const user = req.planUser || await db.users.findById(req.userId)
      if (!user) return res.status(404).json({ message: 'User not found' })

      const check = canUseFeature(user, feature)
      if (!check.allowed) {
        return res.status(403).json({
          message: check.message,
          code: check.code,
          requiredPlan: check.requiredPlan,
        })
      }

      req.planUser = user
      next()
    } catch (err) {
      next(err)
    }
  }
}
