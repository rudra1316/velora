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

export function storageLimitBytes() {
  return STORAGE_LIMIT_BYTES.free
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

export function buildPlanPayload(user) {
  const features = getPlanFeatures()
  return {
    plan: user?.plan || 'free',
    effectivePlan: 'free',
    isPlanActive: false,
    planStatus: 'inactive',
    planExpiresAt: user?.planExpiresAt || null,
    features,
  }
}
