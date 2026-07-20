import 'dotenv/config'
import mongoose from 'mongoose'

const uri = process.env.MONGODB_URI
if (!uri) {
  console.error('MONGODB_URI is not set in backend/.env')
  process.exit(1)
}

const safeUri = uri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:***@')
console.log('Cluster:', safeUri)

async function fetchPublicIp() {
  try {
    const res = await fetch('https://api.ipify.org?format=json', { signal: AbortSignal.timeout(5000) })
    const data = await res.json()
    return data.ip || null
  } catch (_) {
    return null
  }
}

try {
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 15000,
    connectTimeoutMS: 15000,
  })
  console.log('SUCCESS — MongoDB Atlas is connected.')
  await mongoose.disconnect()
} catch (err) {
  const publicIp = await fetchPublicIp()
  console.error('\nFAILED —', err.message)
  if (publicIp) {
    console.error(`\nAdd this IP in MongoDB Atlas → Network Access:\n  ${publicIp}`)
  }
  process.exit(1)
}
