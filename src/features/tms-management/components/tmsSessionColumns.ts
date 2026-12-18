import { h } from 'vue'
import { createColumnHelper, type ColumnDef } from '@tanstack/vue-table'

import StatusBadge from '@/components/StatusBadge.vue'
import { measureColumn } from '@/components/ui/data-table/measureColumn'
import TableTextLink from '@/components/TableTextLink.vue'
import '@/components/ui/data-table/types'
import ToolkitNameCell from '@/features/exercise-management/components/ToolkitNameCell.vue'
import { hasDistinctActor, viaLabel, type AuditActor } from '@/lib/auditActor'
import { joinCommaTokens } from '@/lib/commaTokens'
import { formatInstantForCenter } from '@/lib/datetime'

import { formatDuration } from '../composables/useTmsTimer'
import { COMPLETED_SESSION_SORT_COLUMNS, sessionColumnHeader, type SessionSort } from './sessionSort'
import TmsSessionRowActions from './TmsSessionRowActions.vue'

export type TmsSessionTableRow = {
  id: string
  toolkitId?: string | null
  agentName?: string | null
  createdBy?: AuditActor | null
  toolkitName?: string | null
  subtaskName?: string | null
  startedAt: string
  endedAt?: string | null
  center?: string | null
  domain?: string | null
  pl1?: string | null
  pl2?: string | null
  pl3?: string | null
  carriers?: string[]
  sites?: string[]
  customerCountries?: string[]
  netDurationSeconds: number
  processedVolume: number | null
  reference?: string | null
  remarks?: string | null
  cycleTimeSeconds?: number | null
  enabled?: boolean
}

export type TmsSessionColumnOptions = {
  showActions?: boolean
  showStatus?: boolean
  showToolkitScope?: boolean
  canToggleEnabled?: boolean
  togglingId?: string
  cycleTimeHeader?: string
  cycleTimeWithUnit?: boolean
  onOpen?: (id: string) => void
  onToggleEnabled?: (id: string) => void
  onToolkitInfo?: (row: TmsSessionTableRow) => void
  sort?: SessionSort | null
  onSort?: (id: string) => void
  sortableIds?: ReadonlySet<string>
}

function joined(values: string[] | null | undefined) {
  const text = values?.filter((item) => item.trim()).join(', ')
  return text || '—'
}

function joinedCountries(values: string[] | null | undefined) {
  return joinCommaTokens(values) || '—'
}

const columnHelper = createColumnHelper<TmsSessionTableRow>()

function columnHeader(label: string, columnId: string, options: TmsSessionColumnOptions) {
  return sessionColumnHeader(label, columnId, {
    sort: options.sort,
    onSort: options.onSort,
    sortableIds: options.sortableIds ?? COMPLETED_SESSION_SORT_COLUMNS,
  })
}

export function formatSessionVolume(processedVolume: number | null | undefined) {
  if (processedVolume == null) return '—'
  const volume = Number(processedVolume)
  return Number.isFinite(volume) ? String(volume) : '—'
}

export function cycleTimeVolume(processedVolume: number | null | undefined) {
  const volume = Number(processedVolume)
  return Number.isFinite(volume) && volume > 0 ? volume : null
}

export function cycleTime(row: TmsSessionTableRow, withUnit = true) {
  const suffix = withUnit ? 's' : ''
  if (row.cycleTimeSeconds != null) return `${row.cycleTimeSeconds}${suffix}`
  const volume = cycleTimeVolume(row.processedVolume)
  if (volume == null) return '—'
  return `${Math.round(row.netDurationSeconds / volume)}${suffix}`
}

export function createTmsSessionColumns(
  options: TmsSessionColumnOptions = {},
): ColumnDef<TmsSessionTableRow>[] {
  const columns = [
    columnHelper.accessor('id', {
      header: columnHeader('Session No', 'id', options),
      cell: ({ row }) => {
        const id = row.original.id
        if (!options.onOpen) return h('span', { class: 'font-mono' }, id)
        return h(
          TableTextLink,
          {
            class: 'font-mono',
            title: `View ${id}`,
            onClick: () => options.onOpen?.(id),
          },
          () => id,
        )
      },
    }),
    columnHelper.display({
      id: 'agent',
      header: 'Created by',
      cell: ({ row }) =>
        h('div', { class: 'grid gap-0.5' }, [
          h('span', row.original.agentName || '—'),
          hasDistinctActor(row.original.createdBy)
            ? h('span', { class: 'text-xs text-muted-foreground' }, viaLabel(row.original.createdBy))
            : null,
        ]),
    }),
    columnHelper.display({
      id: 'toolkitName',
      header: columnHeader('Toolkit', 'toolkitName', options),
      cell: ({ row }) =>
        h(ToolkitNameCell, {
          name: row.original.toolkitName || '—',
          canInfo: Boolean(options.onToolkitInfo && row.original.toolkitId && row.original.toolkitName),
          onInfo: () => options.onToolkitInfo?.(row.original),
        }),
    }),
  ]
  if (options.showToolkitScope) {
    columns.push(
      columnHelper.accessor((row) => row.center || '—', {
        id: 'center',
        header: columnHeader('GBS Center', 'center', options),
      }),
      columnHelper.accessor((row) => row.domain || '—', {
        id: 'domain',
        header: columnHeader('Domain', 'domain', options),
      }),
      columnHelper.accessor((row) => row.pl1 || '—', {
        id: 'pl1',
        header: columnHeader('PL1', 'pl1', options),
      }),
      columnHelper.accessor((row) => row.pl2 || '—', {
        id: 'pl2',
        header: columnHeader('PL2', 'pl2', options),
      }),
      columnHelper.accessor((row) => row.pl3 || '—', {
        id: 'pl3',
        header: columnHeader('PL3', 'pl3', options),
      }),
      columnHelper.accessor((row) => joined(row.carriers), {
        id: 'carriers',
        header: 'Carrier',
      }),
      columnHelper.accessor((row) => joined(row.sites), {
        id: 'sites',
        header: 'GBS Site',
      }),
      columnHelper.accessor((row) => joinedCountries(row.customerCountries), {
        id: 'customerCountries',
        header: 'Customer Country',
      }),
    )
  }
  columns.push(
    columnHelper.accessor((row) => row.subtaskName || '—', {
      id: 'subtaskName',
      header: columnHeader('Subtask', 'subtaskName', options),
      cell: ({ getValue }) => {
        const text = String(getValue() ?? '').trim() || '—'
        return h('span', { class: 'block max-w-xs truncate', title: text === '—' ? undefined : text }, text)
      },
    }),
    columnHelper.accessor((row) => formatInstantForCenter(row.startedAt, row.center), {
      id: 'startedAt',
      header: columnHeader('Start', 'startedAt', options),
    }),
    columnHelper.accessor((row) => formatInstantForCenter(row.endedAt, row.center), {
      id: 'endedAt',
      header: columnHeader('End', 'endedAt', options),
    }),
    columnHelper.accessor((row) => formatDuration(row.netDurationSeconds), {
      id: 'duration',
      header: columnHeader('Duration', 'duration', options),
      meta: measureColumn,
    }),
    columnHelper.accessor((row) => cycleTime(row, options.cycleTimeWithUnit ?? true), {
      id: 'cycleTime',
      header: columnHeader(options.cycleTimeHeader ?? 'Cycle Time', 'cycleTime', options),
      meta: measureColumn,
    }),
    columnHelper.accessor((row) => row.reference || '—', {
      id: 'reference',
      header: columnHeader('Reference', 'reference', options),
      cell: ({ getValue }) => {
        const text = String(getValue() ?? '').trim() || '—'
        return h('span', { class: 'block max-w-sm truncate', title: text === '—' ? undefined : text }, text)
      },
    }),
    columnHelper.accessor((row) =>
      formatSessionVolume(row.processedVolume),
    {
      id: 'volume',
      header: columnHeader('Volume', 'volume', options),
      meta: measureColumn,
    }),
    columnHelper.accessor((row) => row.remarks || '—', {
      id: 'remarks',
      header: 'Remarks',
      meta: { cellClass: 'w-52 max-w-52' },
      cell: ({ getValue }) => {
        const text = String(getValue() ?? '—')
        return h('div', { class: 'truncate', title: text === '—' ? undefined : text }, text)
      },
    }),
  )
  if (options.showStatus) {
    columns.push(
      columnHelper.accessor((row) => (row.enabled === false ? 'Disabled' : 'Enabled'), {
        id: 'enabled',
        header: 'Status',
        meta: { headerClass: 'min-w-[5.75rem]', cellClass: 'min-w-[5.75rem]' },
        cell: ({ row }) =>
          h(StatusBadge, { status: row.original.enabled === false ? 'Disabled' : 'Enabled' }),
      }),
    )
  }

  if (options.showActions === false || !options.canToggleEnabled) {
    return columns as ColumnDef<TmsSessionTableRow>[]
  }

  return [
    ...columns,
    columnHelper.display({
      id: 'actions',
      header: () => h('div', { class: 'text-right' }, 'Action'),
      enableHiding: false,
      enableResizing: false,
      cell: ({ row }) =>
        h(TmsSessionRowActions, {
          enabled: row.original.enabled !== false,
          toggling: options.togglingId === row.original.id,
          onToggleEnabled: () => options.onToggleEnabled?.(row.original.id),
        }),
      meta: { headerClass: 'text-right', cellClass: 'text-right' },
    }),
  ] as ColumnDef<TmsSessionTableRow>[]
}
