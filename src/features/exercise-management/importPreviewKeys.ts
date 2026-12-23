import { addDaysIso, shiftYearMonth } from './periodWindows'

function nextKey(key: string): string | null {
  if (/^\d{4}-\d{2}$/.test(key)) return shiftYearMonth(key, 1)
  if (/^\d{4}-\d{2}-\d{2}$/.test(key)) return addDaysIso(key, 1)
  return null
}

function rangeLabel(start: string, end: string): string {
  return start === end ? start : `${start} – ${end}`
}

/** Compact month/date lists for import confirm dialogs. */
export function formatImportKeyList(keys: string[] | undefined): string {
  if (!keys || keys.length === 0) return 'None'
  const sorted = [...keys].sort()
  const ranges: string[] = []
  let start = sorted[0]!
  let prev = start
  for (let i = 1; i < sorted.length; i++) {
    const key = sorted[i]!
    if (nextKey(prev) === key) {
      prev = key
      continue
    }
    ranges.push(rangeLabel(start, prev))
    start = key
    prev = key
  }
  ranges.push(rangeLabel(start, prev))
  if (ranges.length === 1) {
    return sorted.length > 12 ? `${sorted.length} (${ranges[0]})` : ranges[0]!
  }
  if (ranges.length <= 4) return ranges.join(', ')
  return `${sorted.length} (${sorted[0]} – ${sorted[sorted.length - 1]})`
}

function collectMissingKeys(keys: string[]): string[] {
  const sorted = [...keys].sort()
  const missing: string[] = []
  for (let i = 1; i < sorted.length; i++) {
    const previous = sorted[i - 1]
    const current = sorted[i]
    if (!previous || !current) continue
    let cursor = nextKey(previous)
    while (cursor && cursor < current) {
      missing.push(cursor)
      cursor = nextKey(cursor)
    }
  }
  return missing
}

function formatMissingRanges(keys: string[]): string {
  if (keys.length === 0) return ''
  const ranges: string[] = []
  let start = keys[0]!
  let prev = start
  for (let i = 1; i < keys.length; i++) {
    const key = keys[i]!
    if (nextKey(prev) === key) {
      prev = key
      continue
    }
    ranges.push(rangeLabel(start, prev))
    start = key
    prev = key
  }
  ranges.push(rangeLabel(start, prev))
  return ranges.join(', ')
}

export function missingMonthMessage(months: string[]): string {
  return `Missing months: ${formatMissingRanges(collectMissingKeys(months))}.`
}

export function missingDateMessage(dates: string[]): string {
  return `Missing dates: ${formatMissingRanges(collectMissingKeys(dates))}.`
}
