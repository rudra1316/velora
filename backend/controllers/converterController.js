import { existsSync, mkdirSync, readdirSync, rmSync, unlinkSync } from 'fs'
import { join, dirname, extname, basename } from 'path'
import { execFile } from 'child_process'
import { promisify } from 'util'
import { v4 as uuid } from 'uuid'
import { fileURLToPath } from 'url'
import { tmpdir } from 'os'
import { logDocumentActivity } from '../utils/activityLogger.js'

const execFileAsync = promisify(execFile)
const __dirname = dirname(fileURLToPath(import.meta.url))
const tempDir = join(__dirname, '..', 'uploads', 'converted')
const isWindows = process.platform === 'win32'

try {
  mkdirSync(tempDir, { recursive: true })
} catch (_) {}

function normalizeSofficeCandidate(candidate) {
  if (!candidate) return null

  const trimmed = String(candidate).trim()
  if (!trimmed) return null

  if (isWindows && trimmed.toLowerCase().endsWith('soffice.exe')) {
    const comPath = `${trimmed.slice(0, -4)}.com`
    if (existsSync(comPath)) return comPath
  }

  return trimmed
}

function getDefaultSofficeCandidates() {
  if (isWindows) {
    return [
      'C:\\Program Files\\LibreOffice\\program\\soffice.com',
      'C:\\Program Files (x86)\\LibreOffice\\program\\soffice.com',
    ]
  }

  return [
    '/usr/bin/libreoffice',
    '/usr/bin/soffice',
    '/Applications/LibreOffice.app/Contents/MacOS/soffice',
    'libreoffice',
    'soffice',
  ]
}

const sofficeCandidates = [
  normalizeSofficeCandidate(process.env.LIBREOFFICE_PATH),
  ...getDefaultSofficeCandidates().map(normalizeSofficeCandidate),
].filter(Boolean)

const PDF_UNSUPPORTED_LO_TARGETS = new Set(['pptx', 'ppt', 'xlsx', 'xls'])

const CONVERT_FILTERS = {
  pdf: 'pdf:writer_pdf_Export',
  docx: 'docx:MS Word 2007 XML',
  pptx: 'pptx:Impress MS PowerPoint 2007 XML',
  xlsx: 'xlsx:Calc MS Excel 2007 XML',
}

let sofficePath = null

function cleanup(filePath) {
  if (filePath && existsSync(filePath)) {
    try { unlinkSync(filePath) } catch (_) {}
  }
}

function cleanupDir(dirPath) {
  if (dirPath && existsSync(dirPath)) {
    try { rmSync(dirPath, { recursive: true, force: true }) } catch (_) {}
  }
}

async function logConversion(req, operation) {
  if (!req.userId) return
  try {
    await logDocumentActivity(req.userId, { operation })
  } catch (err) {
    console.error('Conversion history write failed:', err.message)
  }
}

async function findSoffice() {
  if (sofficePath) return sofficePath

  const tried = new Set()

  for (const candidate of sofficeCandidates) {
    const resolved = normalizeSofficeCandidate(candidate)
    if (!resolved || tried.has(resolved.toLowerCase())) continue
    tried.add(resolved.toLowerCase())

    try {
      if (resolved.includes('\\') && !existsSync(resolved)) continue
      await execFileAsync(resolved, ['--headless', '--version'], {
        timeout: 15000,
        windowsHide: true,
        env: buildLibreOfficeEnv(resolved),
      })
      sofficePath = resolved
      return sofficePath
    } catch (_) {}
  }

  throw new Error(
    isWindows
      ? 'LibreOffice is not available. Install LibreOffice or set LIBREOFFICE_PATH to soffice.com on Windows.'
      : 'LibreOffice is not available. Install LibreOffice or set LIBREOFFICE_PATH to the soffice binary.'
  )
}

function buildLibreOfficeEnv(soffice) {
  const programDir = dirname(soffice)

  return {
    ...process.env,
    PATH: isWindows
      ? `${programDir}${process.env.PATH ? `;${process.env.PATH}` : ''}`
      : `${programDir}${process.env.PATH ? `:${process.env.PATH}` : ''}`,
    SAL_USE_VCLPLUGIN: process.env.SAL_USE_VCLPLUGIN || 'svp',
  }
}

function buildUserInstallationArg(profileDir) {
  const profileUrl = `file:///${profileDir.replace(/\\/g, '/')}`
  return `-env:UserInstallation=${profileUrl}`
}

function isPdfFile(filePath) {
  return extname(filePath || '').toLowerCase() === '.pdf'
}

function normalizeTargetExt(targetExt) {
  return String(targetExt || '').replace(/^\./, '').toLowerCase()
}

async function convertWithLibreOffice(filePath, targetExt) {
  const ext = normalizeTargetExt(targetExt)
  const inputIsPdf = isPdfFile(filePath)

  if (inputIsPdf && PDF_UNSUPPORTED_LO_TARGETS.has(ext)) {
    throw new Error(
      `LibreOffice cannot export PDF to ${ext.toUpperCase()}. Use the instant browser converter instead.`
    )
  }

  const soffice = await findSoffice()
  const outputDir = join(tempDir, uuid())
  mkdirSync(outputDir, { recursive: true })

  const convertTo = CONVERT_FILTERS[ext] || ext
  const profileDir = join(tmpdir(), `velora-lo-run-${uuid()}`)
  mkdirSync(profileDir, { recursive: true })

  const args = [
    buildUserInstallationArg(profileDir),
    '--headless',
    '--nologo',
    '--nofirststartwizard',
    '--nolockcheck',
    '--convert-to',
    convertTo,
    '--outdir',
    outputDir,
    filePath,
  ]

  try {
    await execFileAsync(soffice, args, {
      timeout: 300000,
      windowsHide: true,
      env: buildLibreOfficeEnv(soffice),
    })
    const files = readdirSync(outputDir)
    const converted = files.find(name => extname(name).toLowerCase() === `.${ext}`)

    if (!converted) {
      if (inputIsPdf) {
        throw new Error(
          `LibreOffice could not convert this PDF to ${ext.toUpperCase()}. Try the instant browser converter.`
        )
      }
      throw new Error(`LibreOffice could not create a ${ext.toUpperCase()} file from this document.`)
    }

    return {
      outputDir,
      outputPath: join(outputDir, converted),
      profileDir,
    }
  } catch (err) {
    cleanupDir(outputDir)
    cleanupDir(profileDir)
    const msg = String(err.stderr || err.message || err)
    if (/no export filter/i.test(msg)) {
      throw new Error(
        `LibreOffice does not support PDF → ${ext.toUpperCase()}. Use the instant browser converter.`
      )
    }
    throw err
  }
}

async function handleConversion(req, res, { targetExt, contentType, downloadName, operation }) {
  const file = req.file
  if (!file) return res.status(400).json({ message: 'File is required' })

  let outputDir
  let profileDir

  try {
    const converted = await convertWithLibreOffice(file.path, targetExt)
    outputDir = converted.outputDir
    profileDir = converted.profileDir

    await logConversion(req, operation)

    res.setHeader('Content-Type', contentType)
    res.download(converted.outputPath, downloadName, err => {
      cleanup(file.path)
      cleanupDir(outputDir)
      cleanupDir(profileDir)
      if (err && !res.headersSent) {
        res.status(500).json({ message: `Download failed: ${err.message}` })
      }
    })
  } catch (err) {
    cleanup(file.path)
    cleanupDir(outputDir)
    cleanupDir(profileDir)
    const message = err.message || 'Conversion failed'
    const useBrowser = /browser converter/i.test(message) || /no export filter/i.test(message)
    res.status(useBrowser ? 422 : 500).json({
      message,
      useBrowserConverter: useBrowser,
    })
  }
}

// GET /api/convert/status
export async function converterStatus(_req, res) {
  try {
    const path = await findSoffice()
    res.json({
      available: true,
      message: 'LibreOffice converter is ready',
      path,
    })
  } catch (err) {
    res.json({
      available: false,
      message: err.message,
    })
  }
}

export async function wordToPdf(req, res) {
  const base = basename(req.file?.originalname || 'document', extname(req.file?.originalname || ''))
  return handleConversion(req, res, {
    targetExt: 'pdf',
    contentType: 'application/pdf',
    downloadName: `${base}.pdf`,
    operation: 'word-to-pdf',
  })
}

export async function pptToPdf(req, res) {
  const base = basename(req.file?.originalname || 'presentation', extname(req.file?.originalname || ''))
  return handleConversion(req, res, {
    targetExt: 'pdf',
    contentType: 'application/pdf',
    downloadName: `${base}.pdf`,
    operation: 'ppt-to-pdf',
  })
}

export async function excelToPdf(req, res) {
  const base = basename(req.file?.originalname || 'spreadsheet', extname(req.file?.originalname || ''))
  return handleConversion(req, res, {
    targetExt: 'pdf',
    contentType: 'application/pdf',
    downloadName: `${base}.pdf`,
    operation: 'excel-to-pdf',
  })
}

export async function pdfToWord(req, res) {
  const base = basename(req.file?.originalname || 'document', '.pdf')
  return handleConversion(req, res, {
    targetExt: 'docx',
    contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    downloadName: `${base}.docx`,
    operation: 'pdf-to-word',
  })
}

export async function pdfToPpt(req, res) {
  const base = basename(req.file?.originalname || 'presentation', '.pdf')
  return handleConversion(req, res, {
    targetExt: 'pptx',
    contentType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    downloadName: `${base}.pptx`,
    operation: 'pdf-to-ppt',
  })
}

export async function pdfToExcel(req, res) {
  const base = basename(req.file?.originalname || 'spreadsheet', '.pdf')
  return handleConversion(req, res, {
    targetExt: 'xlsx',
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    downloadName: `${base}.xlsx`,
    operation: 'pdf-to-excel',
  })
}
