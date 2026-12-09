import { h } from 'vue'
import { createColumnHelper, type ColumnDef } from '@tanstack/vue-table'

import CreatedByText from '@/components/CreatedByText.vue'
import '@/components/ui/data-table/types'
import { formatInstantForCenter } from '@/lib/datetime'

import { auditActionLabel, auditEntityLabel, type AuditEventRow } from '../types'

const columnHelper = createColumnHelper<AuditEventRow>()

export const auditColumns = [
  columnHelper.accessor('occurredAt', {
    id: 'occurredAt',
    header: 'Time',
    size: 190,
    cell: ({ getValue }) => formatInstantForCenter(getValue(), null, { seconds: true }),
  }),
  columnHelper.display({
    id: 'actor',
    header: 'Actor',
    size: 180,
    cell: ({ row }) => h(CreatedByText, { actor: row.original.actor }),
  }),
  columnHelper.accessor((row) => auditActionLabel(row.action), {
    id: 'action',
    header: 'Action',
    size: 120,
  }),
  columnHelper.accessor((row) => auditEntityLabel(row.entityType), {
    id: 'entityType',
    header: 'Object type',
    size: 160,
  }),
  columnHelper.accessor((row) => row.objectLabel?.trim() || '—', {
    id: 'object',
    header: 'Object',
    size: 240,
  }),
] as ColumnDef<AuditEventRow>[]
