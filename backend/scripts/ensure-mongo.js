import 'dotenv/config'
import { spawn } from 'child_process'
import { existsSync, mkdirSync } from 'fs'
import net from 'net'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'
import { clearActiveMongoUri } from './mongoActiveUri.js'

function usesRemoteMongo() {
  const uri = process.env.MONGODB_URI || ''
  return uri.startsWith('mongodb+srv://') || !/127\.0\.0\.1|localhost/.test(uri)
}

const __dirname = dirname(fileURLToPath(import.meta.url))
const backendRoot = join(__dirname, '..')
const dataDir = join(backendRoot, 'data', 'mongo')
const port = Number(process.env.MONGODB_PORT || 27017)

const ATLAS_CONNECT_OPTIONS = {
  serverSelectionTimeoutMS: 12000,
  connectTimeoutMS: 12000,
}

const mongodCandidates = [
  process.env.MONGOD_PATH,
  'C:\\Program Files\\MongoDB\\Server\\8.3\\bin\\mongod.exe',
  'C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe',
  'C:\\Program Files\\MongoDB\\Server\\7.0\\bin\\mongod.exe',
].filter(Boolean)

function isMongoRunning() {
  return new Promise(resolve => {
    const socket = net.createConnection({ port, host: '127.0.0.1' })
    socket.setTimeout(1500)
    socket.on('connect', () => {
      socket.end()
      resolve(true)
    })
    socket.on('timeout', () => {
      socket.destroy()
      resolve(false)
    })
    socket.on('error', () => resolve(false))
  })
}

function findMongod() {
  return mongodCandidates.find(path => existsSync(path)) || null
}

function startMongod(mongodPath) {
  mkdirSync(dataDir, { recursive: true })

  const child = spawn(
    mongodPath,
    ['--dbpath', dataDir, '--port', String(port), '--bind_ip', '127.0.0.1'],
    { detached: true, stdio: 'ignore', windowsHide: true }
  )
  child.unref()
}

async function waitForMongo(maxAttempts = 20) {
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    if (await isMongoRunning()) return true
    await new Promise(resolve => setTimeout(resolve, 500))
  }
  return false
}

async function fetchPublicIp() {
  try {
    const res = await fetch('https://api.ipify.org?format=json', { signal: AbortSignal.timeout(5000) })
    const data = await res.json()
    return data.ip || null
  } catch (_) {
    return null
  }
}

async function connectAtlas(uri) {
  const mongoose = (await import('mongoose')).default
  await mongoose.connect(uri, ATLAS_CONNECT_OPTIONS)
  await mongoose.disconnect()
}

function printAtlasHelp(publicIp) {
  console.error('\nCannot connect to MongoDB Atlas.')
  console.error('\nYour current public IP (add this in Atlas):')
  if (publicIp) {
    console.error(`  → ${publicIp}`)
  } else {
    console.error('  → Could not detect — visit https://whatismyip.com')
  }
  console.error('\nSteps to fix:')
  console.error('  1. Open https://cloud.mongodb.com')
  console.error('  2. Select your project → Network Access')
  console.error('  3. Click "Add IP Address" → "Add Current IP Address"')
  if (publicIp) {
    console.error(`     (or enter manually: ${publicIp}/32)`)
  }
  console.error('  4. Wait 1–2 minutes, then run: npm run dev')
  console.error('\nFor development only, you can use "Allow Access from Anywhere" (0.0.0.0/0).\n')
}

async function verifyRemoteMongo() {
  const uri = process.env.MONGODB_URI
  if (!uri) {
    console.error('MONGODB_URI is missing in backend/.env')
    process.exit(1)
  }

  const isDev = process.env.NODE_ENV !== 'production'

  const maxAttempts = 3
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      await connectAtlas(uri)
      clearActiveMongoUri()
      console.log('MongoDB Atlas reachable')
      return
    } catch (err) {
      if (attempt < maxAttempts) {
        console.log(`Atlas connection attempt ${attempt}/${maxAttempts} failed, retrying...`)
        await new Promise(resolve => setTimeout(resolve, 3000))
        continue
      }

      const publicIp = await fetchPublicIp()
      console.error(err.message)

      if (isDev) {
        const fellBack = await tryLocalMongoDevFallback(publicIp)
        if (fellBack) return
        console.warn(
          '\nDevelopment mode: Atlas is unreachable and local MongoDB is not available.\n' +
          'The API will try an in-memory MongoDB when it starts (data is not persisted).\n' +
          'For real data, whitelist your IP in Atlas or set MONGODB_URI=mongodb://127.0.0.1:27017/velora\n'
        )
        clearActiveMongoUri()
        return
      }

      printAtlasHelp(publicIp)
      process.exit(1)
    }
  }
}

async function tryLocalMongoDevFallback(publicIp) {
  const fallbackUri = process.env.MONGODB_URI_FALLBACK || 'mongodb://127.0.0.1:27017/velora'

  if (await isMongoRunning()) {
    const { setActiveMongoUri } = await import('./mongoActiveUri.js')
    setActiveMongoUri(fallbackUri)
    console.warn(`Atlas unreachable — using local MongoDB at 127.0.0.1:${port}`)
    if (publicIp) {
      console.warn(`(To use Atlas again, whitelist ${publicIp} in MongoDB Atlas → Network Access)`)
    }
    return true
  }

  const mongodPath = findMongod()
  if (!mongodPath) return false

  console.warn('Atlas unreachable — starting local MongoDB for development...')
  startMongod(mongodPath)
  if (!(await waitForMongo())) return false

  const { setActiveMongoUri } = await import('./mongoActiveUri.js')
  setActiveMongoUri(fallbackUri)
  console.log(`Local MongoDB ready on 127.0.0.1:${port}`)
  if (publicIp) {
    console.warn(`(To use Atlas instead, whitelist ${publicIp} in MongoDB Atlas → Network Access)`)
  }
  return true
}

async function main() {
  if (usesRemoteMongo()) {
    console.log('Using MongoDB Atlas (remote cluster)')
    await verifyRemoteMongo()
    return
  }

  if (await isMongoRunning()) {
    clearActiveMongoUri()
    console.log(`MongoDB already running on 127.0.0.1:${port}`)
    return
  }

  const mongodPath = findMongod()
  if (!mongodPath) {
    console.error(
      'MongoDB is not running and mongod.exe was not found.\n' +
      'Install MongoDB or set MONGOD_PATH in .env, then run: npm run mongo:start'
    )
    process.exit(1)
  }

  console.log(`Starting MongoDB (${mongodPath})...`)
  startMongod(mongodPath)

  if (!(await waitForMongo())) {
    console.error('MongoDB failed to start on 127.0.0.1:' + port)
    process.exit(1)
  }

  clearActiveMongoUri()
  console.log(`MongoDB ready on 127.0.0.1:${port}`)
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
