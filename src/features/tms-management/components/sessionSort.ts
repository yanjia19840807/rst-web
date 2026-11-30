import { columnSortHeader, nextColumnSort, type ColumnSort } from '@/components/ui/data-table/columnSort'

export type SessionSortDirection = ColumnSort['direction']

export type SessionSort = ColumnSort

export const SESSION_SORT_DEFAULT: SessionSort = { id: 'startedAt', direction: 'desc' }

export const COMPLETED_SESSION_SORT_COLUMNS = new Set([
  'id',
  'toolkitName',
  'center',
  'domain',
  'pl1',
  'pl2',
  'pl3',
  'subtaskName',
  'startedAt',
  'endedAt',
  'duration',
  'cycleTime',
  'reference',
  'volume',
])

export const PAUSED_SESSION_SORT_COLUMNS = new Set(['id', 'startedAt', 'pausedAt', 'reference'])

export const EMBEDDED_TMS_SORT_COLUMNS = new Set([
  'id',
  'toolkitName',
  'subtaskName',
  'startedAt',
  'endedAt',
  'duration',
  'cycleTime',
  'reference',
  'volume',
])

const TEXT_SORT_COLUMNS = new Set([
  'id',
  'toolkitName',
  'center',
  'domain',
  'pl1',
  'pl2',
  'pl3',
  'subtaskName',
  'reference',
])

export function nextSessionSort(current: SessionSort, columnId: string): SessionSort {
  return nextColumnSort(current, columnId, TEXT_SORT_COLUMNS)
}

export function sessionColumnHeader(
  label: string,
  columnId: string,
  options: {
    sort?: SessionSort
    onSort?: (id: string) => void
    sortableIds?: ReadonlySet<string>
  },
) {
  return columnSortHeader(label, columnId, options)
}
