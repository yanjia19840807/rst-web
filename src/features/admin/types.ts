export type BackupContent = 'DATA' | 'SCHEMA_DATA'

export type RestoreStep = 'PREPARE' | 'LOAD' | 'CHECK' | 'SWITCH'

export type RestoreRun = {
  id: string
  action: 'RESTORE' | 'UNDO'
  state: 'RUNNING' | 'COMPLETED' | 'FAILED'
  step: RestoreStep
  tablesDone: number
  tablesTotal: number
  environment?: string | null
  actorCcgid: string
  actorName?: string | null
  startedAt: string
  finishedAt?: string | null
  error?: string | null
}

export type DatabaseOverview = {
  environment: string
  version?: string | null
  restoreEnabled: boolean
  latest?: RestoreRun | null
  /** Restore whose previous data is still kept. */
  undoable?: RestoreRun | null
}

export type BackupInspection = {
  environment: string
  createdAt: string
  kind: BackupContent
  version: string
  currentVersion?: string | null
  otherEnvironment: boolean
  /** Why the file cannot be restored. */
  problem?: string | null
  counts: { label: string; current: number; backup?: number | null }[]
}

export const BACKUP_CONTENTS: { value: BackupContent; label: string; description: string }[] = [
  {
    value: 'DATA',
    label: 'Data',
    description: 'Data only. Restores to the same database version.',
  },
  {
    value: 'SCHEMA_DATA',
    label: 'Schema + data',
    description: 'Table structure and data. Also restores to a newer version.',
  },
]

export const RESTORE_STEPS: { value: RestoreStep; label: string }[] = [
  { value: 'PREPARE', label: 'Create temporary tables' },
  { value: 'LOAD', label: 'Load data' },
  { value: 'CHECK', label: 'Check rows and references' },
  { value: 'SWITCH', label: 'Switch to the restored data' },
]

export function backupContentLabel(value: BackupContent) {
  return BACKUP_CONTENTS.find((item) => item.value === value)?.label ?? value
}

/** `Done`, `Waiting`, or what the running step is doing. */
export function restoreStepState(run: RestoreRun, step: RestoreStep) {
  const position = RESTORE_STEPS.findIndex((item) => item.value === step)
  const current = RESTORE_STEPS.findIndex((item) => item.value === run.step)
  if (position < current) return 'Done'
  if (position > current) return 'Waiting'
  return step === 'LOAD'
    ? `Table ${Math.min(run.tablesDone + 1, run.tablesTotal)} of ${run.tablesTotal}`
    : 'Running'
}
