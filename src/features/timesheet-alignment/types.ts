export interface TimesheetAlignmentLine {
  carrier: string
  site: string
  customerCountry: string
  missing: boolean
  currentDeliveryHc: number | string | null
}

export interface TimesheetAlignmentView {
  structuralDrift: boolean
  outOfScope: boolean
  currentMonthlySyncDate: string | null
  currentDeliveryHc: number | string | null
  lines: TimesheetAlignmentLine[]
  sourceMode?: string | null
}

/**
 * KPI lines that left the current scope. When the Supervisor position or PL3 itself is
 * gone the API marks every line missing, so listing them would hide the real cause.
 */
export function missingAlignmentLines(alignment?: TimesheetAlignmentView | null) {
  if (alignment?.outOfScope) return []
  return alignment?.lines.filter((line) => line.missing) ?? []
}

export function formatKpiLine(line: Pick<TimesheetAlignmentLine, 'carrier' | 'site' | 'customerCountry'>) {
  return `${line.carrier} / ${line.site} / ${line.customerCountry}`
}
