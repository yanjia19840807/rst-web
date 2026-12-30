import { h } from 'vue'
import { createColumnHelper, type ColumnDef } from '@tanstack/vue-table'

import { bindColumnSort, type ColumnSort } from '@/components/ui/data-table/columnSort'

import CreatedByText from '@/components/CreatedByText.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import '@/components/ui/data-table/types'
import ToolkitNameCell from '@/features/exercise-management/components/ToolkitNameCell.vue'
import { joinCommaTokens } from '@/lib/commaTokens'
import { formatInstantForCenter } from '@/lib/datetime'

import type { Toolkit } from '../types'

const columnHelper = createColumnHelper<Toolkit>()

export function agentToolkitSubtaskNames(toolkit: Toolkit) {
  return (
    toolkit.subtasks
      .filter((item) => !item.isDeleted && item.enabled !== false)
      .map((item) => item.name)
      .join('; ') || '—'
  )
}

function distinctValues(values: Array<string | null | undefined>) {
  const seen = new Set<string>()
  const out: string[] = []
  for (const value of values) {
    const token = value?.trim()
    if (token && !seen.has(token)) {
      seen.add(token)
      out.push(token)
    }
  }
  return out
}

function joined(values: string[]) {
  return values.join(', ') || '—'
}

export const AGENT_TOOLKIT_SORT_COLUMNS = new Set([
  'name',
  'center',
  'domain',
  'pl1',
  'pl2',
  'pl3',
  'combineSubtasksTime',
  'referenceRequired',
  'subtasks',
  'createdAt',
  'enabled',
])

export const AGENT_TOOLKIT_TEXT_SORT_COLUMNS = new Set([
  'name',
  'center',
  'domain',
  'pl1',
  'pl2',
  'pl3',
  'combineSubtasksTime',
  'referenceRequired',
  'enabled',
])

export function createAgentToolkitColumns(options: {
  onView: (id: string) => void
  sort?: ColumnSort | null
  onSort?: (id: string) => void
}): ColumnDef<Toolkit>[] {
  const header = bindColumnSort(options, AGENT_TOOLKIT_SORT_COLUMNS)
  return [
    columnHelper.display({
      id: 'name',
      header: header('Toolkit', 'name'),
      cell: ({ row }) =>
        h(ToolkitNameCell, {
          name: row.original.name || '—',
          canInfo: Boolean(row.original.id && row.original.name),
          onInfo: () => options.onView(row.original.id),
        }),
    }),
    columnHelper.accessor((row) => row.center || '—', {
      id: 'center',
      header: header('GBS Center', 'center'),
    }),
    columnHelper.accessor((row) => row.domain || '—', {
      id: 'domain',
      header: header('Domain', 'domain'),
    }),
    columnHelper.accessor((row) => row.pl1 || '—', {
      id: 'pl1',
      header: header('PL1', 'pl1'),
    }),
    columnHelper.accessor((row) => row.pl2 || '—', {
      id: 'pl2',
      header: header('PL2', 'pl2'),
    }),
    columnHelper.accessor((row) => row.pl3Name || '—', {
      id: 'pl3',
      header: header('PL3', 'pl3'),
    }),
    columnHelper.accessor((row) => joined(distinctValues((row.sharedKpiSelections ?? []).map((item) => item.carrier))), {
      id: 'carriers',
      header: 'Carrier',
    }),
    columnHelper.accessor((row) => joined(distinctValues((row.sharedKpiSelections ?? []).map((item) => item.site))), {
      id: 'sites',
      header: 'GBS Site',
    }),
    columnHelper.accessor(
      (row) => joinCommaTokens((row.sharedKpiSelections ?? []).map((item) => item.customerCountry)) || '—',
      {
        id: 'customerCountries',
        header: 'Customer Country',
      },
    ),
    columnHelper.accessor((row) => (row.combineSubtasksTime ? 'Yes' : 'No'), {
      id: 'combineSubtasksTime',
      header: header('Combine Subtask Time', 'combineSubtasksTime'),
    }),
    columnHelper.accessor((row) => (row.referenceRequired ? 'Yes' : 'No'), {
      id: 'referenceRequired',
      header: header('Reference Required', 'referenceRequired'),
    }),
    columnHelper.accessor((row) => agentToolkitSubtaskNames(row), {
      id: 'subtasks',
      header: header('Subtasks', 'subtasks'),
      meta: { cellClass: 'w-64 max-w-64' },
      cell: ({ getValue }) => {
        const text = String(getValue() ?? '—')
        return h('div', { class: 'truncate', title: text === '—' ? undefined : text }, text)
      },
    }),
    columnHelper.display({
      id: 'createdBy',
      header: 'Created by',
      cell: ({ row }) => h(CreatedByText, { actor: row.original.createdBy }),
    }),
    columnHelper.accessor((row) => formatInstantForCenter(row.createdAt, row.center), {
      id: 'createdAt',
      header: header('Created at', 'createdAt'),
    }),
    columnHelper.accessor((row) => (row.enabled === false ? 'Disabled' : 'Enabled'), {
      id: 'enabled',
      header: header('Status', 'enabled'),
      meta: { headerClass: 'min-w-[5.75rem]', cellClass: 'min-w-[5.75rem]' },
      cell: ({ row }) =>
        h(StatusBadge, { status: row.original.enabled === false ? 'Disabled' : 'Enabled' }),
    }),
  ] as ColumnDef<Toolkit>[]
}
