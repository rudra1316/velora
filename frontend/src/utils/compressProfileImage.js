export const PROFILE_IMAGE_MAX_BYTES = 1024 * 1024
export const PROFILE_IMAGE_SIZE_ERROR = 'Please upload an image less than 1 MB'

export function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < PROFILE_IMAGE_MAX_BYTES) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / PROFILE_IMAGE_MAX_BYTES).toFixed(1)} MB`
}

export function validateProfileImageFile(file) {
  if (!file) {
    return { ok: false, message: 'No file selected' }
  }

  if (!file.type.startsWith('image/')) {
    return { ok: false, message: 'Please choose an image file (JPG, PNG, WebP, or GIF)' }
  }

  if (file.size > PROFILE_IMAGE_MAX_BYTES) {
    return {
      ok: false,
      message: `This image is ${formatFileSize(file.size)}. Please upload an image less than 1 MB.`,
    }
  }

  return { ok: true }
}

export function validateProfileImageDataUrl(dataUrl) {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) {
    return { ok: false, message: 'Profile picture must be a valid image' }
  }

  const comma = dataUrl.indexOf(',')
  if (comma === -1) {
    return { ok: false, message: 'Profile picture must be a valid image' }
  }

  const bytes = Math.floor(dataUrl.slice(comma + 1).length * 0.75)
  if (bytes > PROFILE_IMAGE_MAX_BYTES) {
    return {
      ok: false,
      message: `This image is ${formatFileSize(bytes)}. Please upload an image less than 1 MB.`,
    }
  }

  return { ok: true }
}

const MAX_EDGES = [800, 512, 384]

export async function compressProfileImage(file) {
  const fileCheck = validateProfileImageFile(file)
  if (!fileCheck.ok) {
    throw new Error(fileCheck.message)
  }

  const objectUrl = URL.createObjectURL(file)

  try {
    const image = await loadImage(objectUrl)

    for (const maxEdge of MAX_EDGES) {
      let quality = 0.88

      while (quality >= 0.55) {
        const dataUrl = renderToDataUrl(image, maxEdge, quality)
        const dataCheck = validateProfileImageDataUrl(dataUrl)
        if (dataCheck.ok) {
          return dataUrl
        }
        quality -= 0.08
      }
    }

    throw new Error(PROFILE_IMAGE_SIZE_ERROR)
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

function renderToDataUrl(image, maxEdge, quality) {
  const scale = Math.min(1, maxEdge / Math.max(image.width, image.height))
  const width = Math.max(1, Math.round(image.width * scale))
  const height = Math.max(1, Math.round(image.height * scale))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height

  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Could not process image')
  }

  ctx.drawImage(image, 0, 0, width, height)
  return canvas.toDataURL('image/jpeg', quality)
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Could not read image'))
    image.src = src
  })
}
