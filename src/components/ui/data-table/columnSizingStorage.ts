export const MIN_COLUMN_SIZE = 48
export const COLUMN_LAYOUT_STORAGE_PREFIX = 'rst.columnSizing.'

export const COLUMN_LAYOUT = {
  agentCompletedSessions: 'agent-completed-sessions',
  agentToolkits: 'agent-toolkits',
  agentPausedSessions: 'agent-paused-sessions',
  supervisorCompletedSessions: 'supervisor-completed-sessions',
  supervisorToolkits: 'supervisor-toolkits',
  supervisorExercises: 'supervisor-exercises',
  approvalQueue: 'approval-queue',
  rstRepository: 'rst-repository',
  supportRepository: 'support-repository',
  validationWorkflow: 'validation-workflow',
  benchmarking: 'benchmarking',
  exerciseTmsSessions: 'exercise-tms-sessions',
  timesheetActiveSnapshots: 'timesheet-active-snapshots',
  timesheetRecentUploads: 'timesheet-recent-uploads',
  interimActiveSnapshots: 'interim-active-snapshots',
  interimRecentUploads: 'interim-recent-uploads',
  supportCategorySummary: 'support-category-summary',
  sourceTimesheetPeople: 'source-timesheet-people',
  sourceTimesheetPositions: 'source-timesheet-positions',
  sourceTimesheetSeats: 'source-timesheet-seats',
  sourceTimesheetProcess: 'source-timesheet-process',
  sourceTimesheetHc: 'source-timesheet-hc',
  sourceInterimPeople: 'source-interim-people',
  sourceInterimPositions: 'source-interim-positions',
  sourceInterimSeats: 'source-interim-seats',
  sourceInterimProcess: 'source-interim-process',
  sourceInterimHc: 'source-interim-hc',
  referentialProcesses: 'referential-processes',
  referentialCountries: 'referential-countries',
  referentialMappings: 'referential-mappings',
  auditEvents: 'audit-events',
  toolkitAssociatedSupport: 'toolkit-associated-support',
  toolkitAssociatedCalendar: 'toolkit-associated-calendar',
  toolkitAssociatedMonthlyVolume: 'toolkit-associated-monthly-volume',
  toolkitAssociatedDailyVolume: 'toolkit-associated-daily-volume',
  toolkitAssociatedSlotVolume: 'toolkit-associated-slot-volume',
  toolkitScopeAgents: 'toolkit-scope-agents',
} as const

export type ColumnSizeMap = Record<string, number>

export function columnSizingStorageKey(id: string) {
  return `${COLUMN_LAYOUT_STORAGE_PREFIX}${id}`
}

function clampColumnSize(size: number) {
  return Math.max(MIN_COLUMN_SIZE, Math.round(size))
}

export function readColumnSizes(id: string): ColumnSizeMap {
  if (typeof localStorage === 'undefined') return {}
  try {
    const raw = localStorage.getItem(columnSizingStorageKey(id))
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const sizes: ColumnSizeMap = {}
    for (const [columnId, value] of Object.entries(parsed)) {
      if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
        sizes[columnId] = clampColumnSize(value)
      }
    }
    return sizes
  } catch {
    return {}
  }
}

export function writeColumnSizes(id: string, sizes: ColumnSizeMap) {
  if (typeof localStorage === 'undefined') return
  const key = columnSizingStorageKey(id)
  try {
    if (Object.keys(sizes).length === 0) {
      localStorage.removeItem(key)
      return
    }
    localStorage.setItem(key, JSON.stringify(sizes))
  } catch {
    // Ignore private-mode and quota failures. The in-memory layout still applies.
  }
}

/** Widths to apply. Saved columns stay fixed; missing columns use the measured content width. */
export function mergeColumnSizes(
  visibleIds: readonly string[],
  saved: ColumnSizeMap,
  measured: ColumnSizeMap,
  released: ReadonlySet<string> = new Set(),
): ColumnSizeMap | null {
  if (visibleIds.length === 0) return null
  const known = visibleIds.some((id) => saved[id] != null && !released.has(id))
  if (!known) return null
  const merged: ColumnSizeMap = {}
  for (const id of visibleIds) {
    const savedSize = !released.has(id) ? saved[id] : undefined
    const size = savedSize ?? measured[id]
    if (size == null) return null
    merged[id] = clampColumnSize(size)
  }
  return merged
}

/** Persist the committed layout. Released columns and unsaved content widths stay out. */
export function storedColumnSizes(
  previous: ColumnSizeMap,
  visibleIds: readonly string[],
  display: ColumnSizeMap,
  released: ReadonlySet<string>,
): ColumnSizeMap {
  const visible = new Set(visibleIds)
  const next: ColumnSizeMap = {}
  for (const [id, size] of Object.entries(previous)) {
    if (!visible.has(id) && !released.has(id)) next[id] = clampColumnSize(size)
  }
  for (const id of visibleIds) {
    if (released.has(id)) continue
    const size = display[id]
    if (size != null) next[id] = clampColumnSize(size)
  }
  return next
}
