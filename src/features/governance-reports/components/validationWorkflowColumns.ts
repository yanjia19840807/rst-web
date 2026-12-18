import { h } from 'vue'
import { createColumnHelper, type ColumnDef } from '@tanstack/vue-table'

import { bindColumnSort, type ColumnSort } from '@/components/ui/data-table/columnSort'
import { measureColumn } from '@/components/ui/data-table/measureColumn'

import AgingBadge from '@/components/AgingBadge.vue'
import '@/components/ui/data-table/types'
import ToolkitNameCell from '@/features/exercise-management/components/ToolkitNameCell.vue'
import { FieldUnit, withUnit } from '@/features/exercise-management/fieldUnits'

import { joinCommaTokens } from '@/lib/commaTokens'
import { formatCivilDateTime, formatMonth } from '@/lib/datetime'

import { exerciseNoLink } from '../reportSubmission'
import { displayOrDash } from '../reportFormat'
import type { ValidationWorkflowRow } from '../types'
import CapacityCell from './CapacityCell.vue'

export const VALIDATION_SORT_COLUMNS = new Set([
  'exerciseNo',
  'toolkit',
  'sizingMonth',
  'gbs',
  'domain',
  'pl1',
  'pl2',
  'pl3',
  'currentStep',
  'currentOwner',
  'aging',
  'capacityCreation',
  'capacityPct',
  'volumeYoY',
  'submittedDate',
])

export const VALIDATION_TEXT_SORT_COLUMNS = new Set([
  'exerciseNo',
  'toolkit',
  'sizingMonth',
  'gbs',
  'domain',
  'pl1',
  'pl2',
  'pl3',
  'currentStep',
  'currentOwner',
])

export type ValidationWorkflowColumnOptions = {
  onToolkitInfo?: (row: ValidationWorkflowRow) => void
  sort?: ColumnSort | null
  onSort?: (id: string) => void
}

const columnHelper = createColumnHelper<ValidationWorkflowRow>()

function joined(values: string[] | null | undefined) {
  return displayOrDash(values?.filter((item) => item.trim()).join(', '))
}

function joinedCountries(values: string[] | null | undefined) {
  return displayOrDash(joinCommaTokens(values))
}

export function createValidationWorkflowColumns(
  options: ValidationWorkflowColumnOptions = {},
): ColumnDef<ValidationWorkflowRow>[] {
  const header = bindColumnSort(options, VALIDATION_SORT_COLUMNS)
  return [
    columnHelper.accessor('exerciseNo', {
      header: header('Exercise No', 'exerciseNo'),
      cell: ({ row }) =>
        exerciseNoLink('validation', row.original.exerciseNo, row.original.submissionId),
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
    columnHelper.accessor((row) => displayOrDash(row.gbs), { id: 'gbs', header: header('GBS Center', 'gbs') }),
    columnHelper.accessor((row) => displayOrDash(row.domain), { id: 'domain', header: header('Domain', 'domain') }),
    columnHelper.accessor((row) => displayOrDash(row.pl1), { id: 'pl1', header: header('PL1', 'pl1') }),
    columnHelper.accessor((row) => displayOrDash(row.pl2), { id: 'pl2', header: header('PL2', 'pl2') }),
    columnHelper.accessor((row) => displayOrDash(row.pl3), { id: 'pl3', header: header('PL3', 'pl3') }),
    columnHelper.accessor((row) => joined(row.carriers), { id: 'carriers', header: 'Carrier' }),
    columnHelper.accessor((row) => joined(row.sites), { id: 'sites', header: 'GBS Site' }),
    columnHelper.accessor((row) => joinedCountries(row.customerCountries), {
      id: 'customerCountries',
      header: 'Customer Country',
    }),
    columnHelper.accessor((row) => displayOrDash(row.currentStep), {
      id: 'currentStep',
      header: header('Current Step', 'currentStep'),
    }),
    columnHelper.accessor((row) => displayOrDash(row.currentOwner), {
      id: 'currentOwner',
      header: header('Current Owner', 'currentOwner'),
    }),
    columnHelper.display({
      id: 'aging',
      header: header(withUnit('Aging', FieldUnit.days), 'aging'),
      cell: ({ row }) => h(AgingBadge, { days: row.original.agingDays }),
      meta: measureColumn,
    }),
    columnHelper.display({
      id: 'capacityCreation',
      header: header(withUnit('Capacity Creation', FieldUnit.hc), 'capacityCreation'),
      cell: ({ row }) => h(CapacityCell, { value: row.original.capacityCreation }),
      meta: measureColumn,
    }),
    columnHelper.display({
      id: 'capacityPct',
      header: header(withUnit('Capacity Creation', FieldUnit.percent), 'capacityPct'),
      cell: ({ row }) => h(CapacityCell, { value: row.original.capacityPct, percent: true }),
      meta: measureColumn,
    }),
    columnHelper.accessor((row) => row.volumeYoY || '—', {
      id: 'volumeYoY',
      header: header(withUnit('Volume Increase YoY', FieldUnit.percent), 'volumeYoY'),
      meta: measureColumn,
    }),
    columnHelper.accessor((row) => formatCivilDateTime(row.submittedDate), {
      id: 'submittedDate',
      header: header('Submitted at', 'submittedDate'),
    }),
  ] as ColumnDef<ValidationWorkflowRow>[]
}
