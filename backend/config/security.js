const isProduction = process.env.NODE_ENV === 'production'

let cachedConfig = null

function requireEnv(name, minLength = 8) {
  const value = process.env[name]
  if (!value || value.length < minLength) {
    console.error(`FATAL: ${name} must be set${minLength > 0 ? ` (min ${minLength} chars)` : ''} before starting the server.`)
    process.exit(1)
  }
  return value
}

export function validateSecurityConfig() {
  if (cachedConfig) return cachedConfig

  if (isProduction) {
    requireEnv('JWT_SECRET', 32)
    if (!process.env.MONGODB_URI) {
      console.error('FATAL: MONGODB_URI must be set in production.')
      process.exit(1)
    }
  }

  const jwtSecret = process.env.JWT_SECRET
  const weakDefaults = [
    'docflow-secret-key-change-in-production',
    'secret',
    'changeme',
    'your-secret-key',
  ]
  if (jwtSecret && weakDefaults.includes(jwtSecret)) {
    console.error('FATAL: JWT_SECRET is a known weak default. Generate a strong random secret.')
    process.exit(1)
  }

  cachedConfig = {
    isProduction,
    jwtSecret: jwtSecret || (isProduction ? null : 'dev-only-jwt-secret-not-for-production'),
    bindHost: process.env.BIND_HOST || (isProduction ? '0.0.0.0' : '127.0.0.1'),
  }
  return cachedConfig
}

export function getJwtSecret() {
  const { jwtSecret } = validateSecurityConfig()
  if (!jwtSecret) {
    console.error('FATAL: JWT_SECRET is required.')
    process.exit(1)
  }
  return jwtSecret
}
