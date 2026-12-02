import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
export const MONGO_ACTIVE_URI_FILE = join(__dirname, '..', '.mongo-active-uri')

export function clearActiveMongoUri() {
  try {
    if (existsSync(MONGO_ACTIVE_URI_FILE)) unlinkSync(MONGO_ACTIVE_URI_FILE)
  } catch (_) {}
}

export function setActiveMongoUri(uri) {
  writeFileSync(MONGO_ACTIVE_URI_FILE, String(uri).trim(), 'utf8')
}

export function readActiveMongoUri() {
  try {
    if (!existsSync(MONGO_ACTIVE_URI_FILE)) return null
    return readFileSync(MONGO_ACTIVE_URI_FILE, 'utf8').trim() || null
  } catch (_) {
    return null
  }
}

export function resolveMongoConnectionUri() {
  return readActiveMongoUri()
    || process.env.MONGODB_URI
    || 'mongodb://127.0.0.1:27017/velora'
}