import type { AuditActor } from '@/lib/auditActor'

export type AuditChange = {
  field: string
  from?: string | null
  to?: string | null
}

export type AuditDetail = {
  changes: AuditChange[]
  note?: string | null
}

export type AuditEventRow = {
  id: string
  occurredAt: string
  entityType: string
  action: string
  objectLabel?: string | null
  actor?: AuditActor | null
  detail?: AuditDetail | null
}

export type AuditPage = {
  items: AuditEventRow[]
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export type AuditQuery = {
  from: string
  to: string
  entityType: string
  action: string
  q: string
  page: number
  pageSize: number
}

export const AUDIT_ENTITY_TYPES = [
  { value: 'TMS_SESSION', label: 'TMS session' },
  { value: 'EXERCISE', label: 'Exercise' },
  { value: 'TOOLKIT', label: 'Toolkit' },
  { value: 'TOOLKIT_SUBTASK', label: 'Subtask' },
  { value: 'TIMESHEET_SYNC', label: 'Source data import' },
  { value: 'CENTER_SOURCE', label: 'Center source' },
  { value: 'SITE_MAPPING', label: 'Site mapping' },
  { value: 'SYNC_ALERT', label: 'Sync alert' },
  { value: 'CENTER_LTH', label: 'Center LTH' },
  { value: 'CENTER_DOMAIN_HEAD', label: 'Domain Head' },
  { value: 'SUPPORT_CATEGORY', label: 'Support Category' },
  { value: 'REGION', label: 'Region' },
  { value: 'CLUSTER', label: 'Cluster' },
  { value: 'MAIL_PREFERENCE', label: 'Mail preference' },
  { value: 'DELEGATION', label: 'Delegation' },
  { value: 'DATABASE', label: 'Database' },
] as const

export const AUDIT_ACTIONS = [
  { value: 'CREATE', label: 'Create' },
  { value: 'UPDATE', label: 'Update' },
  { value: 'DELETE', label: 'Delete' },
  { value: 'DISABLE', label: 'Disable' },
  { value: 'ENABLE', label: 'Enable' },
  { value: 'SUBMIT', label: 'Submit' },
  { value: 'PAUSE', label: 'Pause' },
  { value: 'RESUME', label: 'Resume' },
  { value: 'END', label: 'End' },
  { value: 'DISCARD', label: 'Discard' },
  { value: 'APPROVE', label: 'Approve' },
  { value: 'RETURN', label: 'Return' },
  { value: 'REVOKE', label: 'Revoke' },
  { value: 'RESTORE', label: 'Restore' },
  { value: 'UNDO', label: 'Undo' },
  { value: 'DOWNLOAD', label: 'Download' },
] as const

type AuditActionValue = (typeof AUDIT_ACTIONS)[number]['value']

/**
 * Actions each object records. Update and Delete on TMS session, Delete on Toolkit and
 * Disable on Delegation only match historical rows.
 */
const ACTIONS_BY_ENTITY: Record<string, readonly AuditActionValue[]> = {
  TMS_SESSION: [
    'CREATE',
    'UPDATE',
    'DELETE',
    'PAUSE',
    'RESUME',
    'END',
    'DISCARD',
    'ENABLE',
    'DISABLE',
  ],
  EXERCISE: ['CREATE', 'UPDATE', 'DELETE', 'SUBMIT', 'APPROVE', 'RETURN'],
  TOOLKIT: ['CREATE', 'UPDATE', 'DELETE', 'ENABLE', 'DISABLE'],
  TOOLKIT_SUBTASK: ['CREATE', 'UPDATE', 'ENABLE', 'DISABLE'],
  TIMESHEET_SYNC: ['CREATE'],
  CENTER_SOURCE: ['CREATE', 'UPDATE'],
  SITE_MAPPING: ['CREATE', 'UPDATE', 'DELETE'],
  SYNC_ALERT: ['UPDATE'],
  CENTER_LTH: ['CREATE', 'UPDATE', 'DELETE'],
  CENTER_DOMAIN_HEAD: ['CREATE', 'UPDATE', 'DELETE'],
  SUPPORT_CATEGORY: ['CREATE', 'UPDATE', 'DELETE'],
  REGION: ['CREATE', 'UPDATE', 'DELETE'],
  CLUSTER: ['CREATE', 'UPDATE', 'DELETE'],
  MAIL_PREFERENCE: ['UPDATE'],
  DELEGATION: ['CREATE', 'REVOKE', 'DISABLE'],
  DATABASE: ['RESTORE', 'UNDO', 'DOWNLOAD'],
}

const entityLabels = new Map(AUDIT_ENTITY_TYPES.map((item) => [item.value, item.label]))
const actionLabels = new Map(AUDIT_ACTIONS.map((item) => [item.value, item.label]))

export function auditActionsFor(entityType?: string | null) {
  const allowed = entityType ? ACTIONS_BY_ENTITY[entityType] : undefined
  if (!allowed) return AUDIT_ACTIONS
  const values = new Set<string>(allowed)
  return AUDIT_ACTIONS.filter((item) => values.has(item.value))
}

export function auditEntityLabel(value?: string | null) {
  if (!value) return '—'
  return entityLabels.get(value as (typeof AUDIT_ENTITY_TYPES)[number]['value']) ?? value
}

export function auditActionLabel(value?: string | null) {
  if (!value) return '—'
  return actionLabels.get(value as (typeof AUDIT_ACTIONS)[number]['value']) ?? value
}

/** Actions that end the object, so its old values are shown without an arrow. */
const ENDING_ACTIONS = new Set(['DELETE', 'REVOKE'])

/** One line per change, then the note. */
export function auditDetailLines(row: Pick<AuditEventRow, 'action' | 'detail'>): string[] {
  const changes = row.detail?.changes ?? []
  const lines = changes.map((change) => `${change.field}: ${changeText(change, row.action)}`)
  const note = row.detail?.note?.trim()
  return note ? [...lines, note] : lines
}

function changeText(change: AuditChange, action: string) {
  const { from, to } = change
  if (!from) return to || '—'
  if (to) return `${from} → ${to}`
  return ENDING_ACTIONS.has(action) || change.field.endsWith(' removed') ? from : `${from} → —`
}
