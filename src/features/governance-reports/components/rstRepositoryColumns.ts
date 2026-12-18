import { h } from 'vue'
import { createColumnHelper, type ColumnDef } from '@tanstack/vue-table'

import { bindColumnSort, type ColumnSort } from '@/components/ui/data-table/columnSort'
import { measureColumn } from '@/components/ui/data-table/measureColumn'

import '@/components/ui/data-table/types'

import { formatCivilDateTime, formatMonth } from '@/lib/datetime'
import ToolkitNameCell from '@/features/exercise-management/components/ToolkitNameCell.vue'
import { FieldUnit, withUnit } from '@/features/exercise-management/fieldUnits'

import { exerciseNoLink } from '../reportSubmission'
import { formatHc } from '../reportFormat'
import type { RepositoryListView, RepositoryRow } from '../types'
import CapacityCell from './CapacityCell.vue'

export const REPOSITORY_SORT_COLUMNS = new Set([
  'exerciseId',
  'toolkit',
  'sizingMonth',
  'country',
  'domain',
  'pl1',
  'pl2',
  'pl3',
  'carrier',
  'site',
  'kpi',
  'deliveryHc',
  'rsHc',
  'support',
  'capacityCreation',
  'capacityPct',
  'volumeYoY',
  'validatedDate',
])

export const REPOSITORY_TEXT_SORT_COLUMNS = new Set([
  'exerciseId',
  'toolkit',
  'sizingMonth',
  'country',
  'domain',
  'pl1',
  'pl2',
  'pl3',
  'carrier',
  'site',
  'kpi',
])

export type RstRepositoryColumnOptions = {
  onToolkitInfo?: (row: RepositoryRow) => void
  sort?: ColumnSort | null
  onSort?: (id: string) => void
  totals?: Pick<
    RepositoryListView,
    'totalDeliveryHc' | 'totalRightSizingHc' | 'totalSupport' | 'totalCapacityCreation'
  > | null
}

const columnHelper = createColumnHelper<RepositoryRow>()

export function createRstRepositoryColumns(
  options: RstRepositoryColumnOptions = {},
): ColumnDef<RepositoryRow>[] {
  const header = bindColumnSort(options, REPOSITORY_SORT_COLUMNS)
  return [
    columnHelper.accessor('exerciseId', {
      header: header('Exercise No', 'exerciseId'),
      footer: () => 'Total',
      cell: ({ row }) =>
        exerciseNoLink('repository', row.original.exerciseId, row.original.submissionId),
    }),
    columnHelper.display({
      id: 'toolkit',
      header: header('Toolkit', 'toolkit'),
      cell: ({ row }) =>
        h(ToolkitNameCell, {
          name: row.original.toolkit || '—',
          canInfo: Boolean(row.original.exerciseUuid && row.original.toolkit),
          onInfo: () => options.onToolkitInfo?.(row.original),
        }),
    }),
    columnHelper.accessor((row) => formatMonth(row.sizingMonth), {
      id: 'sizingMonth',
      header: header('Sizing Month', 'sizingMonth'),
    }),
    columnHelper.accessor('country', { header: header('GBS Center', 'country') }),
    columnHelper.accessor('domain', { header: header('Domain', 'domain') }),
    columnHelper.accessor('pl1', { header: header('PL1', 'pl1') }),
    columnHelper.accessor('pl2', { header: header('PL2', 'pl2') }),
    columnHelper.accessor('pl3', { header: header('PL3', 'pl3') }),
    columnHelper.accessor('carrier', { header: header('Carrier', 'carrier') }),
    columnHelper.accessor('site', { header: header('GBS Site', 'site') }),
    columnHelper.accessor('kpi', { header: header('Customer Country', 'kpi') }),
    columnHelper.accessor((row) => formatHc(row.deliveryHc), {
      id: 'deliveryHc',
      header: header('Delivery HC', 'deliveryHc'),
      footer: () => formatHc(options.totals?.totalDeliveryHc),
      meta: measureColumn,
    }),
    columnHelper.accessor((row) => formatHc(Number(row.rsHc) > 0 ? row.rsHc : null), {
      id: 'rsHc',
      header: header('Right Sizing HC', 'rsHc'),
      footer: () => formatHc(options.totals?.totalRightSizingHc),
      meta: measureColumn,
    }),
    columnHelper.accessor((row) => formatHc(row.support), {
      id: 'support',
      header: header(withUnit('Production Support', FieldUnit.fte), 'support'),
      footer: () => formatHc(options.totals?.totalSupport),
      meta: measureColumn,
    }),
    columnHelper.display({
      id: 'capacityCreation',
      header: header(withUnit('Capacity Creation', FieldUnit.hc), 'capacityCreation'),
      cell: ({ row }) => h(CapacityCell, { value: row.original.capacityCreation }),
      footer: () => h(CapacityCell, { value: options.totals?.totalCapacityCreation }),
      meta: measureColumn,
    }),
    columnHelper.display({
      id: 'capacityPct',
      header: header(withUnit('Capacity Creation', FieldUnit.percent), 'capacityPct'),
      cell: ({ row }) => h(CapacityCell, { value: row.original.capacityPct, percent: true }),
      footer: () => '—',
      meta: measureColumn,
    }),
    columnHelper.accessor((row) => row.volumeYoY || '—', {
      id: 'volumeYoY',
      header: header(withUnit('Volume Increase YoY', FieldUnit.percent), 'volumeYoY'),
      footer: () => '—',
      meta: measureColumn,
    }),
    columnHelper.accessor((row) => formatCivilDateTime(row.validatedDate), {
      id: 'validatedDate',
      header: header('Validated at', 'validatedDate'),
    }),
  ] as ColumnDef<RepositoryRow>[]
}
