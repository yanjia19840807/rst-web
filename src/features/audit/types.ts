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
] as const

const entityLabels = new Map(AUDIT_ENTITY_TYPES.map((item) => [item.value, item.label]))
const actionLabels = new Map(AUDIT_ACTIONS.map((item) => [item.value, item.label]))

export function auditEntityLabel(value?: string | null) {
  if (!value) return '—'
  return entityLabels.get(value as (typeof AUDIT_ENTITY_TYPES)[number]['value']) ?? value
}

export function auditActionLabel(value?: string | null) {
  if (!value) return '—'
  return actionLabels.get(value as (typeof AUDIT_ACTIONS)[number]['value']) ?? value
}
