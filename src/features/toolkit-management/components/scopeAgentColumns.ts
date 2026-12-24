import { createColumnHelper, type ColumnDef } from '@tanstack/vue-table'

import { bindColumnSort, type ColumnSort } from '@/components/ui/data-table/columnSort'
import '@/components/ui/data-table/types'

import type { ToolkitScopeAgent } from '../types'

export const SCOPE_AGENT_SORT_COLUMNS = new Set(['name', 'ccgid', 'positionId'])
export const SCOPE_AGENT_TEXT_SORT_COLUMNS = SCOPE_AGENT_SORT_COLUMNS
export const SCOPE_AGENT_SORT_DEFAULT: ColumnSort = { id: 'name', direction: 'asc' }

export type ScopeAgentColumnOptions = {
  sort?: ColumnSort | null
  onSort?: (id: string) => void
}

const columnHelper = createColumnHelper<ToolkitScopeAgent>()

export function createScopeAgentColumns(
  options: ScopeAgentColumnOptions = {},
): ColumnDef<ToolkitScopeAgent>[] {
  const header = bindColumnSort(options, SCOPE_AGENT_SORT_COLUMNS)
  return [
    columnHelper.accessor((row) => row.name || row.ccgid, {
      id: 'name',
      header: header('Agent', 'name'),
      cell: ({ row }) => row.original.name || row.original.ccgid,
    }),
    columnHelper.accessor('ccgid', {
      header: header('CCGID', 'ccgid'),
    }),
    columnHelper.accessor('positionId', {
      header: header('Position', 'positionId'),
    }),
  ] as ColumnDef<ToolkitScopeAgent>[]
}
