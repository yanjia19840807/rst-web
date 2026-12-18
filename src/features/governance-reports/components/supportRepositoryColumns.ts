import { h } from 'vue'
import { createColumnHelper, type ColumnDef } from '@tanstack/vue-table'

import { bindColumnSort, type ColumnSort } from '@/components/ui/data-table/columnSort'
import { measureColumn } from '@/components/ui/data-table/measureColumn'

import '@/components/ui/data-table/types'

import { formatCivilDateTime, formatMonth } from '@/lib/datetime'
import ToolkitNameCell from '@/features/exercise-management/components/ToolkitNameCell.vue'
import { FieldUnit, withUnit } from '@/features/exercise-management/fieldUnits'

import { joinCommaTokens } from '@/lib/commaTokens'

import { exerciseNoLink } from '../reportSubmission'
import { displayOrDash, formatHc, formatVolume } from '../reportFormat'
import type { SupportCategorySummary, SupportRepositoryResponse, SupportRow } from '../types'

export const SUPPORT_SORT_COLUMNS = new Set([
  'exerciseNo',
  'toolkit',
  'sizingMonth',
  'center',
  'domain',
  'pl1',
  'pl2',
  'pl3',
  'standardCategory',
  'activity',
  'frequency',
  'volume',
  'uom',
  'fte',
  'validatedDate',
])

export const SUPPORT_TEXT_SORT_COLUMNS = new Set([
  'exerciseNo',
  'toolkit',
  'sizingMonth',
  'center',
  'domain',
  'pl1',
  'pl2',
  'pl3',
  'standardCategory',
  'activity',
  'frequency',
  'uom',
])

export type SupportRowColumnOptions = {
  onToolkitInfo?: (row: SupportRow) => void
  sort?: ColumnSort | null
  onSort?: (id: string) => void
  totals?: Pick<SupportRepositoryResponse, 'totalSupportFte'> | null
}

const categoryHelper = createColumnHelper<SupportCategorySummary>()
const rowHelper = createColumnHelper<SupportRow>()

function joined(values: string[] | null | undefined) {
  return displayOrDash(values?.filter((item) => item.trim()).join(', '))
}

function joinedCountries(values: string[] | null | undefined) {
  return displayOrDash(joinCommaTokens(values))
}

export function createSupportCategoryColumns(
  totals?: Pick<SupportRepositoryResponse, 'totalSupportFte'> | null,
): ColumnDef<SupportCategorySummary>[] {
  return [
    categoryHelper.accessor('category', {
      header: 'Standard Category',
      footer: () => 'Total',
    }),
    categoryHelper.accessor((row) => formatHc(row.supportFte), {
      id: 'supportFte',
      header: withUnit('Support', FieldUnit.fte),
      footer: () => formatHc(totals?.totalSupportFte),
      meta: measureColumn,
    }),
    categoryHelper.accessor((row) => row.pctOfSupport || '—', {
      id: 'pctOfSupport',
      header: '% of support FTE',
      footer: () => (Number(totals?.totalSupportFte) > 0 ? '100.0%' : '0.0%'),
      meta: measureColumn,
    }),
  ] as ColumnDef<SupportCategorySummary>[]
}

export function createSupportRowColumns(
  options: SupportRowColumnOptions = {},
): ColumnDef<SupportRow>[] {
  const header = bindColumnSort(options, SUPPORT_SORT_COLUMNS)
  return [
    rowHelper.accessor('exerciseNo', {
      header: header('Exercise No', 'exerciseNo'),
      footer: () => 'Total',
      cell: ({ row }) =>
        exerciseNoLink('support', row.original.exerciseNo, row.original.submissionId),
    }),
    rowHelper.display({
      id: 'toolkit',
      header: header('Toolkit', 'toolkit'),
      cell: ({ row }) =>
        h(ToolkitNameCell, {
          name: row.original.toolkit || '—',
          canInfo: Boolean(row.original.exerciseUuid && row.original.toolkit),
          onInfo: () => options.onToolkitInfo?.(row.original),
        }),
    }),
    rowHelper.accessor((row) => formatMonth(row.sizingMonth), {
      id: 'sizingMonth',
      header: header('Sizing Month', 'sizingMonth'),
    }),
    rowHelper.accessor('center', { header: header('GBS Center', 'center') }),
    rowHelper.accessor('domain', { header: header('Domain', 'domain') }),
    rowHelper.accessor('pl1', { header: header('PL1', 'pl1') }),
    rowHelper.accessor('pl2', { header: header('PL2', 'pl2') }),
    rowHelper.accessor('pl3', { header: header('PL3', 'pl3') }),
    rowHelper.accessor((row) => joined(row.carriers), { id: 'carriers', header: 'Carrier' }),
    rowHelper.accessor((row) => joined(row.sites), { id: 'sites', header: 'GBS Site' }),
    rowHelper.accessor((row) => joinedCountries(row.customerCountries), {
      id: 'customerCountries',
      header: 'Customer Country',
    }),
    rowHelper.accessor('standardCategory', { header: header('Standard Category', 'standardCategory') }),
    rowHelper.accessor('activity', {
      header: header('Activity', 'activity'),
      cell: ({ getValue }) => {
        const text = String(getValue() ?? '').trim() || '—'
        return h('span', { class: 'block max-w-xs truncate', title: text === '—' ? undefined : text }, text)
      },
    }),
    rowHelper.accessor('frequency', { header: header('Frequency', 'frequency') }),
    rowHelper.accessor((row) => formatVolume(row.volume), {
      id: 'volume',
      header: header(withUnit('Volume', FieldUnit.transactions), 'volume'),
      meta: measureColumn,
    }),
    rowHelper.accessor('uom', { header: header('UOM', 'uom') }),
    rowHelper.accessor((row) => formatHc(row.fte), {
      id: 'fte',
      header: header(withUnit('Support', FieldUnit.fte), 'fte'),
      footer: () => formatHc(options.totals?.totalSupportFte),
      meta: measureColumn,
    }),
    rowHelper.accessor('comments', {
      header: 'Comments',
      cell: ({ getValue }) => {
        const text = String(getValue() ?? '').trim() || '—'
        return h('span', { class: 'block max-w-sm truncate', title: text === '—' ? undefined : text }, text)
      },
    }),
    rowHelper.accessor((row) => formatCivilDateTime(row.validatedDate), {
      id: 'validatedDate',
      header: header('Validated at', 'validatedDate'),
    }),
  ] as ColumnDef<SupportRow>[]
}
