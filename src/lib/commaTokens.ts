/** Keeps each customer country whole. A comma is part of the Referential name. */
export function distinctCommaTokens(
  values: Array<string | null | undefined> | null | undefined,
): string[] {
  const tokens: string[] = []
  const seen = new Set<string>()
  for (const value of values ?? []) {
    if (value == null) continue
    const token = String(value).trim()
    if (token && !seen.has(token)) {
      seen.add(token)
      tokens.push(token)
    }
  }
  return tokens
}

/** Customer Country display: dedupe whole names, then join with commas. */
export function joinCommaTokens(
  values: Array<string | null | undefined> | null | undefined,
): string {
  return distinctCommaTokens(values).join(', ')
}
