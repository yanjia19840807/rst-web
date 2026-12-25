import type { AuditActor } from '@/lib/auditActor'

export type AuditEventRow = {
  id: string
  occurredAt: string
  entityType: string
  action: string
  objectLabel?: string | null
  actor?: AuditActor | null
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
  { value: 'TIMESHEET_SYNC', label: 'Timesheet sync' },
  { value: 'CENTER_LTH', label: 'Center LTH' },
  { value: 'CENTER_DOMAIN_HEAD', label: 'Domain Head' },
  { value: 'SUPPORT_CATEGORY', label: 'Support Category' },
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
] as const

type AuditActionValue = (typeof AUDIT_ACTIONS)[number]['value']

/** Actions each object actually records. Disable on Delegation and Delete on Toolkit are historical rows. */
const ACTIONS_BY_ENTITY: Record<string, readonly AuditActionValue[]> = {
  TMS_SESSION: ['CREATE', 'PAUSE', 'RESUME', 'END', 'DISCARD', 'ENABLE', 'DISABLE'],
  EXERCISE: ['CREATE', 'UPDATE', 'DELETE', 'SUBMIT', 'APPROVE', 'RETURN'],
  TOOLKIT: ['CREATE', 'UPDATE', 'DELETE', 'ENABLE', 'DISABLE'],
  TIMESHEET_SYNC: ['CREATE'],
  CENTER_LTH: ['CREATE', 'UPDATE', 'DELETE'],
  CENTER_DOMAIN_HEAD: ['CREATE', 'UPDATE', 'DELETE'],
  SUPPORT_CATEGORY: ['CREATE', 'UPDATE', 'DELETE'],
  DELEGATION: ['CREATE', 'REVOKE', 'DISABLE'],
  DATABASE: ['RESTORE', 'UNDO'],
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
