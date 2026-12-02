// RGC labels each plan with "<NETWORK> <TYPE>" (e.g. "MTN SME 2", "AIRTEL SMART CASH").
// Every distinct label is its own category, so nothing gets merged together.
const NETWORK_WORDS: Record<string, string[]> = {
  mtn: ['MTN'],
  airtel: ['AIRTEL'],
  glo: ['GLO'],
  '9mobile': ['9MOBILE', 'ETISALAT'],
}

const KEEP_UPPER = new Set(['SME', 'CG', 'SMS', 'MB', 'GB'])

export function rgcCategoryFor(rawCategory: string, network: string): { id: string; name: string } | null {
  const words = String(rawCategory || '').trim().toUpperCase().split(/\s+/).filter(Boolean)
  const networkWords = NETWORK_WORDS[network.toLowerCase()] || [network.toUpperCase()]
  if (!words.some((w) => networkWords.includes(w))) return null

  const rest = words.filter((w) => !networkWords.includes(w))
  const typeWords = rest.length ? rest : ['GENERAL']
  const id = typeWords.join('-').toLowerCase().replace(/[^a-z0-9-]+/g, '')
  const name = typeWords
    .map((w) => (KEEP_UPPER.has(w) || /\d/.test(w) ? w : w.charAt(0) + w.slice(1).toLowerCase()))
    .join(' ')
  return { id, name }
}
