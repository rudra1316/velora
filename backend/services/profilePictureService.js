import { writeFileSync, mkdirSync, existsSync, unlinkSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const avatarsDir = join(__dirname, '..', 'uploads', 'avatars')

const MIME_EXT = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
}

try {
  mkdirSync(avatarsDir, { recursive: true })
} catch (_) {}

export function isDataUrl(value) {
  return typeof value === 'string' && value.startsWith('data:image/')
}

export function saveProfilePicture(userId, dataUrl) {
  const match = String(dataUrl).match(/^data:(image\/[a-z+]+);base64,(.+)$/i)
  if (!match) {
    throw new Error('Invalid image data')
  }

  const mime = match[1].toLowerCase()
  const ext = MIME_EXT[mime] || 'jpg'
  const buffer = Buffer.from(match[2], 'base64')

  if (buffer.length > 5 * 1024 * 1024) {
    throw new Error('Image too large')
  }

  clearProfilePictureFiles(userId)

  const filename = `${userId}.${ext}`
  writeFileSync(join(avatarsDir, filename), buffer)
  return `/uploads/avatars/${filename}`
}

export function clearProfilePictureFiles(userId) {
  for (const ext of Object.values(MIME_EXT)) {
    const file = join(avatarsDir, `${userId}.${ext}`)
    if (existsSync(file)) {
      unlinkSync(file)
    }
  }
}

export async function migrateEmbeddedProfilePictures(User) {
  const users = await User.find({
    profilePicture: { $regex: '^data:image/' },
  }).lean()

  if (!users.length) return

  for (const user of users) {
    try {
      const sizeMb = (user.profilePicture.length / 1024 / 1024).toFixed(1)
      const path = saveProfilePicture(user.id, user.profilePicture)
      await User.updateOne({ id: user.id }, { profilePicture: path })
      console.log(`Profile picture migrated for ${user.email} (${sizeMb} MB embedded -> ${path})`)
    } catch (err) {
      console.log(`Profile picture migration failed for ${user.id}:`, err.message)
      await User.updateOne({ id: user.id }, { profilePicture: null })
    }
  }
}
