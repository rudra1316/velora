import { readFileSync, existsSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
export const EMAIL_LOGO_CID = 'velora-logo@velora'

function getAppUrl() {
  const base = process.env.PUBLIC_APP_URL || process.env.FRONTEND_URL || ''
  return base ? base.replace(/\/$/, '') : null
}

function getPublicLogoUrl() {
  const appUrl = getAppUrl()
  if (!appUrl || !/^https:\/\//i.test(appUrl)) return null
  return `${appUrl}/logo.png`
}

export function getEmailLogoAttachment() {
  const candidates = [
    join(__dirname, '../assets/velora-logo.png'),
    join(__dirname, '../assets/velora-logo.jpg'),
    join(__dirname, '../../frontend/public/logo.png'),
    join(__dirname, '../assets/velora-logo.svg'),
  ]

  const path = candidates.find(file => existsSync(file))
  if (!path) return null

  const isSvg = path.endsWith('.svg')
  return {
    filename: isSvg ? 'velora-logo.svg' : 'velora-logo.png',
    path,
    cid: EMAIL_LOGO_CID,
    contentDisposition: 'inline',
  }
}

export function buildEmailLogoHtml() {
  const publicLogo = getPublicLogoUrl()
  const attachment = getEmailLogoAttachment()

  if (publicLogo) {
    return `
      <img
        src="${publicLogo}"
        alt="Velora"
        width="148"
        height="40"
        style="display:block;height:auto;max-width:148px;border:0;"
      />
    `.trim()
  }

  if (attachment && !attachment.filename.endsWith('.svg')) {
    return `
      <img
        src="cid:${EMAIL_LOGO_CID}"
        alt="Velora"
        width="148"
        height="40"
        style="display:block;height:auto;max-width:148px;border:0;"
      />
    `.trim()
  }

  return `
    <table role="presentation" cellspacing="0" cellpadding="0">
      <tr>
        <td style="padding-right:12px;vertical-align:middle;">
          <div style="width:44px;height:44px;border-radius:13px;background:#059669;text-align:center;line-height:44px;">
            <span style="font-family:Georgia,'Times New Roman',serif;font-size:24px;font-weight:700;color:#ffffff;">V</span>
          </div>
        </td>
        <td style="vertical-align:middle;">
          <span style="font-family:Georgia,'Times New Roman',serif;font-size:28px;font-weight:700;color:#059669;letter-spacing:-0.02em;">Velora</span>
        </td>
      </tr>
    </table>
  `.trim()
}

export function buildOtpSubject(code, purpose) {
  if (purpose === 'signup') {
    return `${code} is your Velora sign-up code`
  }
  return `${code} is your Velora password reset code`
}

export function buildOtpEmailText(code, purpose) {
  const action = purpose === 'signup' ? 'sign up to Velora' : 'reset your Velora password'
  const appUrl = getAppUrl()

  return [
    'Velora — Verification Code',
    '',
    `Use this code to ${action}:`,
    '',
    code,
    '',
    'This code expires in 10 minutes.',
    '',
    'If you did not request this code, you can safely ignore this email.',
    '',
    appUrl ? `Velora: ${appUrl}` : 'Velora — AI Document Studio',
  ].join('\n')
}

export function buildOtpEmailHtml(code, purpose) {
  const action = purpose === 'signup' ? 'complete your sign up' : 'reset your password'
  const title = purpose === 'signup' ? 'Sign-up verification' : 'Password reset verification'
  const appUrl = getAppUrl()
  const logoHtml = buildEmailLogoHtml()
  const year = new Date().getFullYear()

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light" />
  <meta name="supported-color-schemes" content="light" />
  <title>Velora verification code</title>
</head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">
    Your Velora verification code is ${code}. It expires in 10 minutes.
  </div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f8fafc;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;">
          <tr>
            <td style="padding:24px 24px 16px;border-bottom:1px solid #f1f5f9;">
              ${logoHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:24px;">
              <p style="margin:0 0 6px;font-size:13px;font-weight:600;color:#6b7280;">${title}</p>
              <h1 style="margin:0 0 16px;font-size:22px;line-height:1.35;color:#111827;font-weight:700;">
                Your verification code
              </h1>
              <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#4b5563;">
                Enter this code to ${action}. For your security, it expires in 10 minutes.
              </p>
              <div style="text-align:center;padding:18px 12px;border-radius:10px;background:#f9fafb;border:1px solid #e5e7eb;">
                <p style="margin:0;font-size:32px;font-weight:700;letter-spacing:0.28em;color:#111827;font-family:Consolas,Monaco,monospace;">${code}</p>
              </div>
              <p style="margin:20px 0 0;font-size:14px;line-height:1.6;color:#6b7280;">
                Do not share this code. Velora will never ask for it by phone or message.
              </p>
              ${appUrl ? `
              <p style="margin:18px 0 0;font-size:14px;line-height:1.6;color:#4b5563;">
                Return to Velora:
                <a href="${appUrl}/auth" style="color:#059669;text-decoration:none;font-weight:600;">${appUrl}/auth</a>
              </p>` : ''}
            </td>
          </tr>
          <tr>
            <td style="padding:16px 24px 22px;background:#f9fafb;border-top:1px solid #f1f5f9;">
              <p style="margin:0;font-size:12px;line-height:1.6;color:#9ca3af;text-align:center;">
                If you did not request this email, you can ignore it.<br />
                © ${year} Velora
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim()
}
