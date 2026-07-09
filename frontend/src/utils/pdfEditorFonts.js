import 'regenerator-runtime/runtime'
import fontkit from '@pdf-lib/fontkit'

import notoSansLatin400 from '@fontsource/noto-sans/files/noto-sans-latin-400-normal.woff2?url'
import notoSansLatin700 from '@fontsource/noto-sans/files/noto-sans-latin-700-normal.woff2?url'
import notoSansLatinExt400 from '@fontsource/noto-sans/files/noto-sans-latin-ext-400-normal.woff2?url'
import notoSansLatinExt700 from '@fontsource/noto-sans/files/noto-sans-latin-ext-700-normal.woff2?url'
import notoSansDevanagari400 from '@fontsource/noto-sans-devanagari/files/noto-sans-devanagari-devanagari-400-normal.woff2?url'
import notoSansDevanagari700 from '@fontsource/noto-sans-devanagari/files/noto-sans-devanagari-devanagari-700-normal.woff2?url'
import notoSansGujarati400 from '@fontsource/noto-sans-gujarati/files/noto-sans-gujarati-gujarati-400-normal.woff2?url'
import notoSansGujarati700 from '@fontsource/noto-sans-gujarati/files/noto-sans-gujarati-gujarati-700-normal.woff2?url'
import notoSansTamil400 from '@fontsource/noto-sans-tamil/files/noto-sans-tamil-tamil-400-normal.woff2?url'
import notoSansTamil700 from '@fontsource/noto-sans-tamil/files/noto-sans-tamil-tamil-700-normal.woff2?url'
import notoSansBengali400 from '@fontsource/noto-sans-bengali/files/noto-sans-bengali-bengali-400-normal.woff2?url'
import notoSansBengali700 from '@fontsource/noto-sans-bengali/files/noto-sans-bengali-bengali-700-normal.woff2?url'
import notoSansTelugu400 from '@fontsource/noto-sans-telugu/files/noto-sans-telugu-telugu-400-normal.woff2?url'
import notoSansTelugu700 from '@fontsource/noto-sans-telugu/files/noto-sans-telugu-telugu-700-normal.woff2?url'
import notoSansKannada400 from '@fontsource/noto-sans-kannada/files/noto-sans-kannada-kannada-400-normal.woff2?url'
import notoSansKannada700 from '@fontsource/noto-sans-kannada/files/noto-sans-kannada-kannada-700-normal.woff2?url'
import notoSansMalayalam400 from '@fontsource/noto-sans-malayalam/files/noto-sans-malayalam-malayalam-400-normal.woff2?url'
import notoSansMalayalam700 from '@fontsource/noto-sans-malayalam/files/noto-sans-malayalam-malayalam-700-normal.woff2?url'
import notoSansGurmukhi400 from '@fontsource/noto-sans-gurmukhi/files/noto-sans-gurmukhi-gurmukhi-400-normal.woff2?url'
import notoSansGurmukhi700 from '@fontsource/noto-sans-gurmukhi/files/noto-sans-gurmukhi-gurmukhi-700-normal.woff2?url'
import notoSansOriya400 from '@fontsource/noto-sans-oriya/files/noto-sans-oriya-oriya-400-normal.woff2?url'
import notoSansOriya700 from '@fontsource/noto-sans-oriya/files/noto-sans-oriya-oriya-700-normal.woff2?url'

/** Fonts for PDF editor preview (CSS) and export (WOFF2 bytes for pdf-lib) */
export const EDITOR_FONTS = {
  'Noto Sans': {
    css: '"Noto Sans", sans-serif',
    url: notoSansLatin400,
    boldUrl: notoSansLatin700,
  },
  'Noto Sans Latin Extended': {
    css: '"Noto Sans", sans-serif',
    url: notoSansLatinExt400,
    boldUrl: notoSansLatinExt700,
  },
  'Noto Sans Devanagari': {
    css: '"Noto Sans Devanagari", sans-serif',
    url: notoSansDevanagari400,
    boldUrl: notoSansDevanagari700,
  },
  'Noto Sans Gujarati': {
    css: '"Noto Sans Gujarati", sans-serif',
    url: notoSansGujarati400,
    boldUrl: notoSansGujarati700,
  },
  'Noto Sans Tamil': {
    css: '"Noto Sans Tamil", sans-serif',
    url: notoSansTamil400,
    boldUrl: notoSansTamil700,
  },
  'Noto Sans Bengali': {
    css: '"Noto Sans Bengali", sans-serif',
    url: notoSansBengali400,
    boldUrl: notoSansBengali700,
  },
  'Noto Sans Telugu': {
    css: '"Noto Sans Telugu", sans-serif',
    url: notoSansTelugu400,
    boldUrl: notoSansTelugu700,
  },
  'Noto Sans Kannada': {
    css: '"Noto Sans Kannada", sans-serif',
    url: notoSansKannada400,
    boldUrl: notoSansKannada700,
  },
  'Noto Sans Malayalam': {
    css: '"Noto Sans Malayalam", sans-serif',
    url: notoSansMalayalam400,
    boldUrl: notoSansMalayalam700,
  },
  'Noto Sans Gurmukhi': {
    css: '"Noto Sans Gurmukhi", sans-serif',
    url: notoSansGurmukhi400,
    boldUrl: notoSansGurmukhi700,
  },
  'Noto Sans Oriya': {
    css: '"Noto Sans Oriya", sans-serif',
    url: notoSansOriya400,
    boldUrl: notoSansOriya700,
  },
}

const SCRIPT_FONT_RULES = [
  { test: (char) => /[\u0A80-\u0AFF]/.test(char), font: 'Noto Sans Gujarati' },
  { test: (char) => /[\u0900-\u097F]/.test(char), font: 'Noto Sans Devanagari' },
  { test: (char) => /[\u0980-\u09FF]/.test(char), font: 'Noto Sans Bengali' },
  { test: (char) => /[\u0A00-\u0A7F]/.test(char), font: 'Noto Sans Gurmukhi' },
  { test: (char) => /[\u0B00-\u0B7F]/.test(char), font: 'Noto Sans Oriya' },
  { test: (char) => /[\u0B80-\u0BFF]/.test(char), font: 'Noto Sans Tamil' },
  { test: (char) => /[\u0C00-\u0C7F]/.test(char), font: 'Noto Sans Telugu' },
  { test: (char) => /[\u0C80-\u0CFF]/.test(char), font: 'Noto Sans Kannada' },
  { test: (char) => /[\u0D00-\u0D7F]/.test(char), font: 'Noto Sans Malayalam' },
]

export const FONT_OPTIONS = Object.keys(EDITOR_FONTS)

const fontBytesCache = new Map()
const fontkitRegistered = new WeakSet()

export function ensurePdfFontkit(pdfDoc) {
  if (!fontkitRegistered.has(pdfDoc)) {
    pdfDoc.registerFontkit(fontkit)
    fontkitRegistered.add(pdfDoc)
  }
}

export function detectFontForChar(char) {
  for (const rule of SCRIPT_FONT_RULES) {
    if (rule.test(char)) return rule.font
  }

  const code = char.codePointAt(0)
  if (code == null) return 'Noto Sans'

  // Basic ASCII
  if (code >= 0x20 && code <= 0x7e) return 'Noto Sans'

  // Currency symbols — ₹ € £ ¥ etc. (Latin subset does not include these)
  if (code >= 0x20a0 && code <= 0x20cf) return 'Noto Sans Devanagari'

  // Common punctuation, letterlike and arrow symbols in office documents
  if (
    (code >= 0x2000 && code <= 0x206f) ||
    (code >= 0x2100 && code <= 0x214f) ||
    (code >= 0x2190 && code <= 0x21ff)
  ) return 'Noto Sans Latin Extended'

  // Accented / extended Latin letters
  if (code >= 0x00a0 && code <= 0x024f) return 'Noto Sans Latin Extended'

  // Broad fallback for remaining Unicode used in Indian office files
  return 'Noto Sans Devanagari'
}

export function detectFontForText(text) {
  for (const char of String(text || '')) {
    const font = detectFontForChar(char)
    if (font !== 'Noto Sans') return font
  }
  return 'Noto Sans'
}

export async function loadFontBytes(fontFamily, bold = false) {
  const config = EDITOR_FONTS[fontFamily] || EDITOR_FONTS['Noto Sans']
  const key = `${fontFamily}-${bold ? 'bold' : 'regular'}`
  if (fontBytesCache.has(key)) return fontBytesCache.get(key)

  const url = bold && config.boldUrl ? config.boldUrl : config.url
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Failed to load font: ${fontFamily}`)
  const bytes = new Uint8Array(await res.arrayBuffer())
  fontBytesCache.set(key, bytes)
  return bytes
}

export async function embedPdfFont(pdfDoc, fontFamily, bold = false) {
  ensurePdfFontkit(pdfDoc)
  const bytes = await loadFontBytes(fontFamily, bold)
  return pdfDoc.embedFont(bytes, { subset: true })
}

export function cssFontFamily(fontFamily) {
  return EDITOR_FONTS[fontFamily]?.css || EDITOR_FONTS['Noto Sans'].css
}
