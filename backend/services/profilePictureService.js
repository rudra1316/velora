import { readFileSync, existsSync, unlinkSync } from 'fs'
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

export function isDataUrl(value) {
  return typeof value === 'string' && value.startsWith('data:image/')
}

function isLocalAvatarPath(value) {
  return typeof value === 'string' && value.startsWith('/uploads/avatars/')
}

const PROFILE_IMAGE_MAX_BYTES = 1024 * 1024
const PROFILE_IMAGE_SIZE_ERROR = 'Please upload an image less than 1 MB'

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < PROFILE_IMAGE_MAX_BYTES) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / PROFILE_IMAGE_MAX_BYTES).toFixed(1)} MB`
}

export function validateProfilePictureDataUrl(dataUrl) {
  const match = String(dataUrl).match(/^data:(image\/[a-z+]+);base64,(.+)$/i)
  if (!match) {
    throw new Error('Invalid image data')
  }

  const mime = match[1].toLowerCase()
  const buffer = Buffer.from(match[2], 'base64')

  if (buffer.length > PROFILE_IMAGE_MAX_BYTES) {
    throw new Error(`This image is ${formatFileSize(buffer.length)}. Please upload an image less than 1 MB.`)
  }

  return `data:${mime};base64,${match[2]}`
}

export { PROFILE_IMAGE_MAX_BYTES, PROFILE_IMAGE_SIZE_ERROR }

function bufferToDataUrl(buffer, mime) {
  return `data:${mime};base64,${buffer.toString('base64')}`
}

function localPathToDataUrl(stored) {
  const filename = stored.split('/').pop()
  const filePath = join(avatarsDir, filename)
  if (!existsSync(filePath)) return null

  const buffer = readFileSync(filePath)
  const ext = filename.split('.').pop()?.toLowerCase()
  const mime = Object.entries(MIME_EXT).find(([, value]) => value === ext)?.[0] || 'image/jpeg'
  return bufferToDataUrl(buffer, mime)
}

export function toPublicUser(user) {
  if (!user) return null
  const { password, ...rest } = user
  if (rest.profilePicture && !isDataUrl(rest.profilePicture)) {
    return { ...rest, profilePicture: null }
  }
  return rest
}

export function clearProfilePictureFiles(userId) {
  for (const ext of Object.values(MIME_EXT)) {
    const file = join(avatarsDir, `${userId}.${ext}`)
    if (existsSync(file)) {
      unlinkSync(file)
    }
  }
}

export async function migrateProfilePicturesToDataUrls(User) {
  const users = await User.find({
    profilePicture: {
      $exists: true,
      $nin: [null, ''],
      $not: /^data:image\//,
    },
  }).lean()

  if (!users.length) return

  for (const user of users) {
    try {
      let dataUrl = null

      if (isLocalAvatarPath(user.profilePicture)) {
        dataUrl = localPathToDataUrl(user.profilePicture)
      }

      if (!dataUrl) {
        await User.updateOne({ id: user.id }, { profilePicture: null })
        clearProfilePictureFiles(user.id)
        continue
      }

      await User.updateOne({ id: user.id }, { profilePicture: dataUrl })
      clearProfilePictureFiles(user.id)
      console.log(`Profile picture stored as data URL in MongoDB for ${user.email || user.id}`)
    } catch (err) {
      console.log(`Profile picture migration failed for ${user.id}:`, err.message)
      await User.updateOne({ id: user.id }, { profilePicture: null })
      clearProfilePictureFiles(user.id)
    }
  }
}
