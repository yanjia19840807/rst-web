import { ArrowDown, ArrowUp, ArrowUpDown } from '@lucide/vue'
import { h } from 'vue'

import { Button } from '@/components/ui/button'

export type ColumnSortDirection = 'asc' | 'desc'

export type ColumnSort = {
  id: string
  direction: ColumnSortDirection
}

export function nextColumnSort(
  current: ColumnSort | null | undefined,
  columnId: string,
  textColumnIds: ReadonlySet<string>,
): ColumnSort {
  if (current?.id === columnId) {
    return { id: columnId, direction: current.direction === 'asc' ? 'desc' : 'asc' }
  }
  return { id: columnId, direction: textColumnIds.has(columnId) ? 'asc' : 'desc' }
}

export function columnSortHeader(
  label: string,
  columnId: string,
  options: {
    sort?: ColumnSort | null
    onSort?: (id: string) => void
    sortableIds?: ReadonlySet<string>
  },
) {
  if (!options.onSort || !options.sortableIds?.has(columnId)) return label
  const active = options.sort?.id === columnId
  const direction = active ? options.sort?.direction : undefined
  const icon = direction === 'asc' ? ArrowUp : direction === 'desc' ? ArrowDown : ArrowUpDown
  return () =>
    h(
      Button,
      {
        type: 'button',
        variant: 'ghost',
        size: 'sm',
        class: '-ml-3 h-8 justify-start gap-0 whitespace-nowrap px-3',
        'aria-label': active
          ? `Sort by ${label}, ${direction === 'asc' ? 'ascending' : 'descending'}`
          : `Sort by ${label}`,
        onClick: () => options.onSort?.(columnId),
      },
      () => [
        h('span', label),
        h(icon, { class: 'ml-2 size-4 shrink-0', 'aria-hidden': 'true' }),
      ],
    )
}

export function bindColumnSort(
  options: { sort?: ColumnSort | null; onSort?: (id: string) => void } | undefined,
  sortableIds: ReadonlySet<string>,
) {
  return (label: string, columnId: string) =>
    columnSortHeader(label, columnId, {
      sort: options?.sort,
      onSort: options?.onSort,
      sortableIds,
    })
}

/** Blank values stay last in either direction. */
export function compareSorted(left: unknown, right: unknown, direction: ColumnSortDirection) {
  const leftBlank = blank(left)
  const rightBlank = blank(right)
  if (leftBlank && rightBlank) return 0
  if (leftBlank) return 1
  if (rightBlank) return -1
  let result = 0
  if (typeof left === 'number' && typeof right === 'number') result = left - right
  else if (typeof left === 'boolean' && typeof right === 'boolean') result = Number(left) - Number(right)
  else {
    result = String(left).localeCompare(String(right), undefined, { numeric: true, sensitivity: 'base' })
  }
  return direction === 'asc' ? result : -result
}

function blank(value: unknown) {
  return value == null || value === '' || (typeof value === 'number' && !Number.isFinite(value))
}
