import { h } from 'vue'
import { createColumnHelper, type ColumnDef } from '@tanstack/vue-table'

import '@/components/ui/data-table/types'
import { hasDistinctActor, viaLabel } from '@/lib/auditActor'
import { formatInstantForCenter } from '@/lib/datetime'

import type { TmsSession } from '../types'
import PausedSessionRowActions from './PausedSessionRowActions.vue'
import { PAUSED_SESSION_SORT_COLUMNS, sessionColumnHeader, type SessionSort } from './sessionSort'

export type PausedSessionColumnOptions = {
  hasRunningSession?: boolean
  resumePending?: boolean
  discardPending?: boolean
  onResume?: (id: string) => void
  onDiscard?: (id: string) => void
  sort?: SessionSort
  onSort?: (id: string) => void
}

function columnHeader(label: string, columnId: string, options: PausedSessionColumnOptions) {
  return sessionColumnHeader(label, columnId, {
    sort: options.sort,
    onSort: options.onSort,
    sortableIds: PAUSED_SESSION_SORT_COLUMNS,
  })
}

const columnHelper = createColumnHelper<TmsSession>()

export function createPausedSessionColumns(
  options: PausedSessionColumnOptions = {},
): ColumnDef<TmsSession>[] {
  return [
    columnHelper.accessor('id', {
      header: columnHeader('Session No', 'id', options),
      cell: ({ row }) => h('span', { class: 'font-mono text-xs' }, row.original.id),
    }),
    columnHelper.display({
      id: 'createdBy',
      header: 'Created by',
      cell: ({ row }) =>
        h('div', { class: 'grid gap-0.5' }, [
          h('span', row.original.agentName || '—'),
          hasDistinctActor(row.original.createdBy)
            ? h('span', { class: 'text-xs text-muted-foreground' }, viaLabel(row.original.createdBy))
            : null,
        ]),
    }),
    columnHelper.accessor((row) => formatInstantForCenter(row.startedAt, row.center), {
      id: 'startedAt',
      header: columnHeader('Start', 'startedAt', options),
    }),
    columnHelper.accessor((row) => formatInstantForCenter(row.pausedAt, row.center), {
      id: 'pausedAt',
      header: columnHeader('Pause', 'pausedAt', options),
    }),
    columnHelper.accessor((row) => row.reference || '—', {
      id: 'reference',
      header: columnHeader('Reference', 'reference', options),
    }),
    columnHelper.display({
      id: 'actions',
      enableHiding: false,
      enableResizing: false,
      header: () => h('div', { class: 'text-right' }, 'Action'),
      cell: ({ row }) =>
        h(PausedSessionRowActions, {
          resumeDisabled: options.resumePending,
          discardDisabled: options.discardPending,
          onResume: () => options.onResume?.(row.original.id),
          onDiscard: () => options.onDiscard?.(row.original.id),
        }),
      meta: { headerClass: 'text-right', cellClass: 'text-right' },
    }),
  ] as ColumnDef<TmsSession>[]
}
