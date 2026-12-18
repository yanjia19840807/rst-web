import { h } from 'vue'
import { createColumnHelper, type ColumnDef } from '@tanstack/vue-table'

import { bindColumnSort, type ColumnSort } from '@/components/ui/data-table/columnSort'
import { measureColumn } from '@/components/ui/data-table/measureColumn'

import '@/components/ui/data-table/types'

import { FieldUnit, withUnit } from '@/features/exercise-management/fieldUnits'
import { formatCivilDateTime, formatMonth } from '@/lib/datetime'

import { formatCapacity, formatPct, formatSeconds } from '../reportFormat'
import type { BenchmarkRow } from '../types'
import CapacityCell from './CapacityCell.vue'

export const BENCHMARK_SORT_COLUMNS = new Set([
  'exerciseNo',
  'sizingMonth',
  'gbs',
  'domain',
  'pl1',
  'pl2',
  'pl3',
  'carrier',
  'site',
  'sharedKpiLine',
  'cycleTime',
  'dailyCapacity',
  'supportRatio',
  'capacityCreation',
  'validatedDate',
])

export const BENCHMARK_TEXT_SORT_COLUMNS = new Set([
  'exerciseNo',
  'sizingMonth',
  'gbs',
  'domain',
  'pl1',
  'pl2',
  'pl3',
  'carrier',
  'site',
  'sharedKpiLine',
])

const columnHelper = createColumnHelper<BenchmarkRow>()

export function createBenchmarkingColumns(options?: {
  sort?: ColumnSort | null
  onSort?: (id: string) => void
}): ColumnDef<BenchmarkRow>[] {
  const header = bindColumnSort(options, BENCHMARK_SORT_COLUMNS)
  return [
    columnHelper.accessor('exerciseNo', { header: header('Exercise No', 'exerciseNo') }),
    columnHelper.accessor((row) => formatMonth(row.sizingMonth), {
      id: 'sizingMonth',
      header: header('Sizing Month', 'sizingMonth'),
    }),
    columnHelper.accessor('gbs', { header: header('GBS Center', 'gbs') }),
    columnHelper.accessor('domain', { header: header('Domain', 'domain') }),
    columnHelper.accessor('pl1', { header: header('PL1', 'pl1') }),
    columnHelper.accessor('pl2', { header: header('PL2', 'pl2') }),
    columnHelper.accessor('pl3', { header: header('PL3', 'pl3') }),
    columnHelper.accessor('carrier', { header: header('Carrier', 'carrier') }),
    columnHelper.accessor('site', { header: header('GBS Site', 'site') }),
    columnHelper.accessor('sharedKpiLine', { header: header('Customer Country', 'sharedKpiLine') }),
    columnHelper.accessor((row) => formatSeconds(row.cycleTimeSeconds), {
      id: 'cycleTime',
      header: header(withUnit('Cycle time', FieldUnit.seconds), 'cycleTime'),
      meta: measureColumn,
    }),
    columnHelper.accessor((row) => formatCapacity(row.dailyCapacityPerAgent), {
      id: 'dailyCapacity',
      header: header(withUnit('Daily Production Capacity / Agent', FieldUnit.transactions), 'dailyCapacity'),
      meta: measureColumn,
    }),
    columnHelper.accessor((row) => formatPct(row.productionSupportRatioPct), {
      id: 'supportRatio',
      header: header(withUnit('Production Support Ratio', FieldUnit.percent), 'supportRatio'),
      meta: measureColumn,
    }),
    columnHelper.display({
      id: 'capacityCreation',
      header: header(withUnit('Capacity Creation', FieldUnit.hc), 'capacityCreation'),
      cell: ({ row }) => h(CapacityCell, { value: row.original.capacityCreation }),
      meta: measureColumn,
    }),
    columnHelper.accessor((row) => formatCivilDateTime(row.validatedDate), {
      id: 'validatedDate',
      header: header('Validated at', 'validatedDate'),
    }),
  ] as ColumnDef<BenchmarkRow>[]
}
