import { PDFDocument } from 'pdf-lib'
import { encryptPDF } from '@pdfsmaller/pdf-encrypt-lite'
import { decryptPDF, isEncrypted } from '@pdfsmaller/pdf-decrypt-lite'
import * as pdfjsLib from 'pdfjs-dist'

const PDFJS_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'

async function getPdfJs() {
  pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER
  return pdfjsLib
}

function normalizeText(value) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

function parsePhrases(input) {
  return [...new Set(
    String(input || '')
      .split(/[\n,;]+/)
      .map(part => part.trim())
      .filter(Boolean)
  )]
}

function parsePageNumbers(input, totalPages) {
  const trimmed = String(input || '').trim().toLowerCase()
  if (!trimmed || trimmed === 'all') {
    return Array.from({ length: totalPages }, (_, i) => i + 1)
  }

  const pages = new Set()
  for (const part of trimmed.split(',')) {
    const segment = part.trim()
    if (!segment) continue
    if (segment.includes('-')) {
      const [startRaw, endRaw] = segment.split('-').map(value => Number(value.trim()))
      if (!Number.isInteger(startRaw) || !Number.isInteger(endRaw)) continue
      const start = Math.min(startRaw, endRaw)
      const end = Math.max(startRaw, endRaw)
      for (let page = start; page <= end; page += 1) {
        if (page >= 1 && page <= totalPages) pages.add(page)
      }
      continue
    }
    const page = Number(segment)
    if (Number.isInteger(page) && page >= 1 && page <= totalPages) pages.add(page)
  }

  return [...pages].sort((a, b) => a - b)
}

function luhnCheck(value) {
  const digits = String(value || '').replace(/\D/g, '')
  if (digits.length < 13 || digits.length > 19) return false

  let sum = 0
  let alternate = false
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits[i])
    if (alternate) {
      digit *= 2
      if (digit > 9) digit -= 9
    }
    sum += digit
    alternate = !alternate
  }
  return sum % 10 === 0
}

function digitCount(value) {
  return String(value || '').replace(/\D/g, '').length
}

function buildSensitiveMatchers(options = {}) {
  const matchers = []

  if (options.detectEmail !== false) {
    matchers.push({
      type: 'email',
      regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
      validate: () => true,
    })
  }

  if (options.detectPhone !== false) {
    matchers.push({
      type: 'phone',
      regex: /(?:\+?\d{1,3}[\s().-]?)?(?:\(?\d{2,4}\)?[\s().-]?)?\d{3,4}[\s().-]?\d{4,6}\b/g,
      validate: match => digitCount(match) >= 10 && digitCount(match) <= 15,
    })
    matchers.push({
      type: 'phone',
      regex: /(?:\+91[\s-]?)?[6-9]\d{9}\b/g,
      validate: match => digitCount(match) >= 10,
    })
  }

  if (options.detectCard !== false) {
    matchers.push({
      type: 'card',
      regex: /\b(?:\d[\s-]*){13,19}\b/g,
      validate: match => luhnCheck(match),
    })
  }

  if (options.detectPan !== false) {
    matchers.push({
      type: 'pan',
      regex: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/gi,
      validate: () => true,
    })
  }

  if (options.detectAadhaar !== false) {
    matchers.push({
      type: 'aadhaar',
      regex: /\b[2-9]\d{3}[\s-]?\d{4}[\s-]?\d{4}\b/g,
      validate: match => digitCount(match) === 12,
    })
  }

  return matchers
}

function findPhraseMatches(text, phrases) {
  const matches = []
  const haystack = text.toLowerCase()

  for (const phrase of phrases) {
    const needle = normalizeText(phrase)
    if (!needle) continue

    let start = 0
    while (start <= haystack.length) {
      const index = haystack.indexOf(needle, start)
      if (index === -1) break
      matches.push({ start: index, end: index + needle.length, type: 'custom' })
      start = index + Math.max(needle.length, 1)
    }
  }

  return matches
}

function findPatternMatches(text, matchers) {
  const matches = []

  for (const matcher of matchers) {
    matcher.regex.lastIndex = 0
    let match = matcher.regex.exec(text)
    while (match) {
      if (matcher.validate(match[0])) {
        matches.push({
          start: match.index,
          end: match.index + match[0].length,
          type: matcher.type,
        })
      }
      match = matcher.regex.exec(text)
    }
  }

  return matches
}

function buildPageTextMap(textContent, viewport) {
  const items = [...textContent.items]
    .filter(item => item.str && String(item.str).trim())
    .map(item => {
      const tx = pdfjsLib.Util.transform(viewport.transform, item.transform)
      const fontSize = Math.hypot(tx[2], tx[3]) || 12
      const x = tx[4]
      const y = tx[5] - fontSize
      const width = Math.max(
        (item.width || 0) * viewport.scale,
        item.str.length * fontSize * 0.45
      )
      return {
        text: item.str,
        x,
        y,
        width,
        height: fontSize * 1.25,
        fontSize,
      }
    })
    .sort((a, b) => a.y - b.y || a.x - b.x)

  const mapped = []
  let text = ''

  for (const item of items) {
    if (text.length > 0) {
      const previous = mapped[mapped.length - 1]
      const sameLine = Math.abs(previous.y - item.y) < Math.max(previous.fontSize, item.fontSize) * 0.55
      const gap = item.x - (previous.x + previous.width)
      if (sameLine && gap > item.fontSize * 0.15) {
        text += ' '
        mapped.push({
          char: ' ',
          x: previous.x + previous.width,
          y: item.y,
          width: Math.max(gap, item.fontSize * 0.25),
          height: item.height,
          fontSize: item.fontSize,
          virtual: true,
        })
      }
    }

    const charWidth = item.width / Math.max(item.text.length, 1)
    for (let index = 0; index < item.text.length; index += 1) {
      mapped.push({
        char: item.text[index],
        x: item.x + index * charWidth,
        y: item.y,
        width: charWidth,
        height: item.height,
        fontSize: item.fontSize,
      })
      text += item.text[index]
    }
  }

  return { text, mapped }
}

function boundsForRange(mapped, start, end) {
  const slice = mapped.slice(start, end).filter(entry => !entry.virtual)
  if (!slice.length) return null

  const x = Math.min(...slice.map(entry => entry.x))
  const y = Math.min(...slice.map(entry => entry.y))
  const right = Math.max(...slice.map(entry => entry.x + entry.width))
  const bottom = Math.max(...slice.map(entry => entry.y + entry.height))

  return {
    x,
    y,
    width: Math.max(right - x, 4),
    height: Math.max(bottom - y, 4),
  }
}

function mergeRedactionBoxes(boxes) {
  const sorted = [...boxes].sort((a, b) => a.y - b.y || a.x - b.x)
  const merged = []

  for (const box of sorted) {
    const padding = 2
    const candidate = {
      x: Math.max(0, box.x - padding),
      y: Math.max(0, box.y - padding),
      width: box.width + padding * 2,
      height: box.height + padding * 2,
    }

    const overlap = merged.find(existing =>
      candidate.x <= existing.x + existing.width
      && candidate.x + candidate.width >= existing.x
      && candidate.y <= existing.y + existing.height
      && candidate.y + candidate.height >= existing.y
    )

    if (overlap) {
      const right = Math.max(overlap.x + overlap.width, candidate.x + candidate.width)
      const bottom = Math.max(overlap.y + overlap.height, candidate.y + candidate.height)
      overlap.x = Math.min(overlap.x, candidate.x)
      overlap.y = Math.min(overlap.y, candidate.y)
      overlap.width = right - overlap.x
      overlap.height = bottom - overlap.y
      continue
    }

    merged.push(candidate)
  }

  return merged
}

async function collectPageRedactionBoxes(pdfPage, options) {
  const viewport = pdfPage.getViewport({ scale: 1, rotation: 0 })
  const textContent = await pdfPage.getTextContent()
  const { text, mapped } = buildPageTextMap(textContent, viewport)
  if (!text.trim()) return { boxes: [], detected: {} }

  const phrases = parsePhrases(options.phrasesInput)
  const matchers = buildSensitiveMatchers(options)
  const matches = [
    ...findPhraseMatches(text, phrases),
    ...findPatternMatches(text, matchers),
  ]

  const detected = {}
  const boxes = []

  for (const match of matches) {
    const bounds = boundsForRange(mapped, match.start, match.end)
    if (!bounds) continue
    boxes.push(bounds)
    detected[match.type] = (detected[match.type] || 0) + 1
  }

  return {
    boxes: mergeRedactionBoxes(boxes),
    detected,
  }
}

async function renderRedactedPage(pdfPage, redactionBoxes, renderScale = 2) {
  const baseViewport = pdfPage.getViewport({ scale: 1 })
  const renderViewport = pdfPage.getViewport({ scale: renderScale })
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(renderViewport.width)
  canvas.height = Math.ceil(renderViewport.height)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Could not render PDF pages in this browser.')

  await pdfPage.render({ canvasContext: context, viewport: renderViewport }).promise

  context.fillStyle = '#000000'
  for (const box of redactionBoxes) {
    context.fillRect(
      box.x * renderScale,
      box.y * renderScale,
      box.width * renderScale,
      box.height * renderScale
    )
  }

  return {
    pngBytes: dataUrlToUint8Array(canvas.toDataURL('image/png')),
    width: baseViewport.width,
    height: baseViewport.height,
  }
}

async function loadPdfJsDocument(file, password) {
  await getPdfJs()
  const bytes = await file.arrayBuffer()
  const loadingTask = pdfjsLib.getDocument({
    data: bytes.slice(0),
    password: password?.trim() || undefined,
  })
  return loadingTask.promise
}

function dataUrlToUint8Array(dataUrl) {
  const base64 = dataUrl.split(',')[1]
  return Uint8Array.from(atob(base64), char => char.charCodeAt(0))
}

async function probePdfAccess(bytes, password) {
  await getPdfJs()
  const loadingTask = pdfjsLib.getDocument({
    data: bytes.slice(0),
    password: password ?? undefined,
  })

  try {
    const pdf = await loadingTask.promise
    return { status: 'open', pdf }
  } catch (err) {
    if (err?.name === 'PasswordException') {
      const needsPassword = err.code === pdfjsLib.PasswordResponses.NEED_PASSWORD
        || err.code === pdfjsLib.PasswordResponses.INCORRECT_PASSWORD
      if (needsPassword && !password) {
        return { status: 'need_password' }
      }
      if (needsPassword && password) {
        return { status: 'wrong_password' }
      }
    }
    throw new Error('Could not read this PDF file.')
  }
}

async function unlockPdfViaRender(bytes, password, originalName) {
  const access = await probePdfAccess(bytes, password)
  if (access.status !== 'open') {
    throw new Error('Incorrect password. Please try again.')
  }

  const { pdf } = access
  const outDoc = await PDFDocument.create()
  const renderScale = 2

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
    const page = await pdf.getPage(pageNum)
    const baseViewport = page.getViewport({ scale: 1 })
    const renderViewport = page.getViewport({ scale: renderScale })
    const canvas = document.createElement('canvas')
    canvas.width = Math.ceil(renderViewport.width)
    canvas.height = Math.ceil(renderViewport.height)
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Could not render PDF pages in this browser.')

    await page.render({ canvasContext: context, viewport: renderViewport }).promise

    const pngBytes = dataUrlToUint8Array(canvas.toDataURL('image/png'))
    const image = await outDoc.embedPng(pngBytes)
    const pdfPage = outDoc.addPage([baseViewport.width, baseViewport.height])
    pdfPage.drawImage(image, {
      x: 0,
      y: 0,
      width: baseViewport.width,
      height: baseViewport.height,
    })
  }

  const unlocked = await outDoc.save()
  return {
    blob: new Blob([unlocked], { type: 'application/pdf' }),
    filename: `unlocked_${originalName}`,
  }
}

export async function detectPdfEncryption(file) {
  const bytes = new Uint8Array(await file.arrayBuffer())
  try {
    const info = await isEncrypted(bytes)
    return { encrypted: Boolean(info.encrypted) }
  } catch (_) {
    const access = await probePdfAccess(bytes)
    return { encrypted: access.status === 'need_password' }
  }
}

export async function unlockPdfClient(file, password) {
  const bytes = new Uint8Array(await file.arrayBuffer())
  const cleanPassword = String(password || '').trim()

  let encrypted = false
  try {
    const info = await isEncrypted(bytes)
    encrypted = Boolean(info.encrypted)
  } catch (_) {
    const access = await probePdfAccess(bytes)
    encrypted = access.status === 'need_password' || access.status === 'wrong_password'
    if (access.status === 'open') {
      throw new Error('This PDF is not password protected.')
    }
  }

  if (!encrypted) {
    throw new Error('This PDF is not password protected.')
  }

  if (!cleanPassword) {
    throw new Error('This PDF is password protected. Enter the password to unlock it.')
  }

  try {
    const decrypted = await decryptPDF(bytes, cleanPassword)
    return {
      blob: new Blob([decrypted], { type: 'application/pdf' }),
      filename: `unlocked_${file.name}`,
    }
  } catch (decryptErr) {
    const message = String(decryptErr?.message || '')
    if (message.includes('Incorrect password')) {
      throw new Error('Incorrect password. Please try again.')
    }
    if (message.includes('not encrypted')) {
      throw new Error('This PDF is not password protected.')
    }
  }

  const verified = await probePdfAccess(bytes, cleanPassword)
  if (verified.status === 'wrong_password' || verified.status === 'need_password') {
    throw new Error('Incorrect password. Please try again.')
  }
  if (verified.status !== 'open') {
    throw new Error('Could not open this PDF with the password provided.')
  }

  try {
    const doc = await PDFDocument.load(bytes, { password: cleanPassword, ignoreEncryption: true })
    const unlocked = await doc.save()
    return {
      blob: new Blob([unlocked], { type: 'application/pdf' }),
      filename: `unlocked_${file.name}`,
    }
  } catch (_) {
    return unlockPdfViaRender(bytes, cleanPassword, file.name)
  }
}

export async function protectPdfClient(file, options = {}) {
  const userPassword = String(options.userPassword || '').trim()
  const confirmPassword = String(options.confirmPassword || '').trim()
  const ownerPassword = String(options.ownerPassword || userPassword).trim()

  if (userPassword.length < 4) {
    throw new Error('User password must be at least 4 characters.')
  }
  if (userPassword !== confirmPassword) {
    throw new Error('Password confirmation does not match.')
  }

  const bytes = new Uint8Array(await file.arrayBuffer())
  const protectedBytes = await encryptPDF(bytes, userPassword, ownerPassword)

  const check = await isEncrypted(protectedBytes)
  if (!check.encrypted) {
    throw new Error('Protection failed. Please try again with a different PDF.')
  }

  return {
    blob: new Blob([protectedBytes], { type: 'application/pdf' }),
    filename: `protected_${file.name}`,
  }
}

export async function redactPdfClient(file, options = {}) {
  const phrases = parsePhrases(options.phrasesInput)
  const autoDetectEnabled = options.detectEmail !== false
    || options.detectPhone !== false
    || options.detectCard !== false
    || options.detectPan !== false
    || options.detectAadhaar !== false

  if (!phrases.length && !autoDetectEnabled) {
    throw new Error('Enable at least one auto-detect option or enter custom text to redact.')
  }

  const pdfJsDoc = await loadPdfJsDocument(file)
  const sourceDoc = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true })
  const totalPages = pdfJsDoc.numPages
  const targetPages = parsePageNumbers(options.pagesInput, totalPages)

  if (!targetPages.length) {
    throw new Error('No valid pages selected for redaction.')
  }

  const outDoc = await PDFDocument.create()
  let redactionCount = 0
  const detected = {
    email: 0,
    phone: 0,
    card: 0,
    pan: 0,
    aadhaar: 0,
    custom: 0,
  }

  for (let pageNum = 1; pageNum <= totalPages; pageNum += 1) {
    const pdfPage = await pdfJsDoc.getPage(pageNum)
    const shouldRedactPage = targetPages.includes(pageNum)
    let redactionBoxes = []

    if (shouldRedactPage) {
      const pageMatches = await collectPageRedactionBoxes(pdfPage, options)
      redactionBoxes = pageMatches.boxes
      Object.entries(pageMatches.detected).forEach(([type, count]) => {
        detected[type] = (detected[type] || 0) + count
        redactionCount += count
      })
    }

    if (redactionBoxes.length > 0) {
      const rendered = await renderRedactedPage(pdfPage, redactionBoxes)
      const image = await outDoc.embedPng(rendered.pngBytes)
      const page = outDoc.addPage([rendered.width, rendered.height])
      page.drawImage(image, {
        x: 0,
        y: 0,
        width: rendered.width,
        height: rendered.height,
      })
      continue
    }

    const [copiedPage] = await outDoc.copyPages(sourceDoc, [pageNum - 1])
    outDoc.addPage(copiedPage)
  }

  if (!redactionCount) {
    throw new Error('No sensitive text found to redact. Try different phrases, pages, or detection options.')
  }

  const bytes = await outDoc.save()
  return {
    blob: new Blob([bytes], { type: 'application/pdf' }),
    filename: `redacted_${file.name}`,
    redactionCount,
    phrases,
    detected,
  }
}

async function extractPagePlainText(pdfDoc, pageNumber) {
  const page = await pdfDoc.getPage(pageNumber)
  const textContent = await page.getTextContent()
  return normalizeText(textContent.items.map(item => item.str).join(' '))
}

function similarityScore(a, b) {
  const left = normalizeText(a)
  const right = normalizeText(b)
  if (!left && !right) return 100
  if (!left || !right) return 0
  if (left === right) return 100

  const leftWords = new Set(left.split(' '))
  const rightWords = new Set(right.split(' '))
  let overlap = 0
  leftWords.forEach(word => {
    if (rightWords.has(word)) overlap += 1
  })
  const union = new Set([...leftWords, ...rightWords]).size
  return union ? Math.round((overlap / union) * 100) : 0
}

export async function comparePdfsClient(fileA, fileB) {
  if (!fileA || !fileB) {
    throw new Error('Upload two PDF files to compare.')
  }

  const pdfjs = await getPdfJs()
  const [bytesA, bytesB] = await Promise.all([
    fileA.arrayBuffer(),
    fileB.arrayBuffer(),
  ])

  const [pdfA, pdfB] = await Promise.all([
    pdfjs.getDocument({ data: bytesA.slice(0) }).promise,
    pdfjs.getDocument({ data: bytesB.slice(0) }).promise,
  ])

  const pageCountA = pdfA.numPages
  const pageCountB = pdfB.numPages
  const maxPages = Math.max(pageCountA, pageCountB)
  const pages = []

  for (let page = 1; page <= maxPages; page += 1) {
    const hasA = page <= pageCountA
    const hasB = page <= pageCountB

    if (!hasA || !hasB) {
      pages.push({
        page,
        status: 'missing',
        summary: !hasA ? 'Missing in first PDF' : 'Missing in second PDF',
      })
      continue
    }

    const [textA, textB] = await Promise.all([
      extractPagePlainText(pdfA, page),
      extractPagePlainText(pdfB, page),
    ])

    if (textA === textB) {
      pages.push({ page, status: 'match', summary: 'Content matches' })
      continue
    }

    pages.push({
      page,
      status: 'different',
      summary: 'Content differs',
      similarity: similarityScore(textA, textB),
      previewA: textA.slice(0, 180),
      previewB: textB.slice(0, 180),
    })
  }

  const differentPages = pages.filter(entry => entry.status !== 'match').length

  return {
    fileA: fileA.name,
    fileB: fileB.name,
    pageCountA,
    pageCountB,
    identical: differentPages === 0,
    differentPages,
    pages,
  }
}
