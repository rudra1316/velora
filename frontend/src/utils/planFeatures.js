export const FREE_DAILY_PDF_OPS = null

export const STORAGE_LIMIT_BYTES = {
  free: 25 * 1024 ** 3,
  pro: 25 * 1024 ** 3,
}

export const FREE_PDF_TOOLS = new Set()
export const FREE_CONVERTER_IDS = new Set()

export function getEffectivePlan() {
  return 'free'
}

export function isPaidPlan() {
  return true
}

export function getPlanFeatures() {
  return {
    effectivePlan: 'free',
    dailyPdfOps: null,
    storageLimitBytes: STORAGE_LIMIT_BYTES.free,
    allPdfTools: true,
    unlimitedProcessing: true,
    crossPlatform: true,
    ocrPdfToWord: true,
    digitalSignatures: true,
    noAds: true,
    customerSupport: true,
    noWatermarks: true,
    premiumSignatures: true,
    fileConverterAll: true,
    pdfEditor: true,
    aiAssistant: true,
    resumeBuilder: true,
  }
}

export function canUsePdfTool() {
  return { allowed: true }
}

export function canUseConverter() {
  return { allowed: true }
}

export function canUseFeature() {
  return { allowed: true, features: getPlanFeatures() }
}

export function hasDailyOpsRemaining() {
  return { allowed: true, remaining: null }
}

export function formatStorage(bytes) {
  if (!bytes) return '0 MB'
  const gb = bytes / (1024 ** 3)
  if (gb >= 1) return `${gb.toFixed(1)} GB`
  const mb = bytes / (1024 ** 2)
  return `${Math.max(mb, 0.1).toFixed(1)} MB`
}
