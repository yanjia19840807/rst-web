import type { SharedKpiKey } from './types'

export function kpiKey(item: SharedKpiKey) {
  return `${item.carrier}\u0000${item.site}\u0000${item.customerCountry}`
}

export type ActiveKpiRow = SharedKpiKey & { missing: boolean }

/**
 * Lines whose country is no longer selected are dropped. They are not missing
 * from the snapshot. A line is missing only after the candidate query for the
 * current countries has settled and does not contain that exact key.
 */
export function activeKpiRows(
  selections: SharedKpiKey[],
  countries: string[],
  candidates: SharedKpiKey[],
  candidatesSettled: boolean,
): ActiveKpiRow[] {
  const selected = new Set(countries)
  return selections
    .filter((selection) => selected.has(selection.customerCountry))
    .map((selection) => ({
      ...selection,
      missing:
        candidatesSettled &&
        !candidates.some((candidate) => kpiKey(candidate) === kpiKey(selection)),
    }))
}
