import 'dotenv/config'
import { spawn } from 'child_process'
import { existsSync, mkdirSync } from 'fs'
import net from 'net'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

function usesRemoteMongo() {
  const uri = process.env.MONGODB_URI || ''
  return uri.startsWith('mongodb+srv://') || !/127\.0\.0\.1|localhost/.test(uri)
}

const __dirname = dirname(fileURLToPath(import.meta.url))
const backendRoot = join(__dirname, '..')
const dataDir = join(backendRoot, 'data', 'mongo')
const port = Number(process.env.MONGODB_PORT || 27017)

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

async function main() {
  if (usesRemoteMongo()) {
    console.log('Using remote MongoDB (Atlas) — skipping local mongod startup')
    return
  }

  if (await isMongoRunning()) {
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

  console.log(`MongoDB ready on 127.0.0.1:${port}`)
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
