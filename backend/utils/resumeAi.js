export function parseSkills(text) {
  return String(text || '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/^skills?:?\s*/i, '')
    .split(/[\n,;|]+/)
    .flatMap(part => part.split(/\s{2,}/))
    .map(item => item.replace(/^[\d.\-*•]+\s*/, '').replace(/^["']|["']$/g, '').trim())
    .filter(item => item.length > 1 && item.length < 60)
    .slice(0, 12)
}

export function parseSummary(text) {
  return String(text || '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/^["']|["']$/g, '')
    .replace(/\*\*/g, '')
    .trim()
}

export function isUsableAiText(text, field) {
  const value = String(text || '').trim()
  if (!value) return false

  if (field === 'skills') {
    const skills = parseSkills(value)
    return skills.length >= 3
  }

  if (field === 'summary') {
    const summary = parseSummary(value)
    return summary.length >= 40 && !/^demo mode/i.test(summary)
  }

  return value.length > 0
}
