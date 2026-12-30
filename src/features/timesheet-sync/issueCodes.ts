/** Turns MISSING_FIELD / INVALID_HC into chip labels. */
export function issueCodeLabel(code: string): string {
  const text = code.trim()
  if (!text) return 'Issue'
  return text
    .split('_')
    .filter(Boolean)
    .map((word, index) => {
      if (word.length <= 3 && word === word.toUpperCase()) return word
      const lower = word.toLowerCase()
      if (index === 0) return lower.charAt(0).toUpperCase() + lower.slice(1)
      return lower
    })
    .join(' ')
}
