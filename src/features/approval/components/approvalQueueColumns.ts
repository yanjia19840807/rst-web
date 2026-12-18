import { h } from 'vue'
import { createColumnHelper, type ColumnDef } from '@tanstack/vue-table'

import { bindColumnSort, type ColumnSort } from '@/components/ui/data-table/columnSort'
import { measureColumn } from '@/components/ui/data-table/measureColumn'

import AgingBadge from '@/components/AgingBadge.vue'
import CreatedByText from '@/components/CreatedByText.vue'
import TableTextLink from '@/components/TableTextLink.vue'
import '@/components/ui/data-table/types'
import { FieldUnit, withUnit } from '@/features/exercise-management/fieldUnits'
import { joinCommaTokens } from '@/lib/commaTokens'
import { formatInstantForCenter, formatMonth } from '@/lib/datetime'
import {
  formatHc,
  formatMeasuredCapacity,
  formatMeasuredHc,
  measuredCapacityTone,
} from '@/lib/hcFormat'

import ScopeChangedBadge from '@/features/timesheet-alignment/components/ScopeChangedBadge.vue'

import {
  AWAITING_REVIEW_TAB,
  approvalQueueTabQuery,
  type ApprovalQueueTab,
} from '../approvalQueueTabs'
import type { ApprovalQueueItem } from '../types'
import ToolkitNameCell from '@/features/exercise-management/components/ToolkitNameCell.vue'

import ApprovalDecisionBadge from './ApprovalDecisionBadge.vue'

export type { ApprovalQueueTab }

export const APPROVAL_SORT_COLUMNS = new Set([
  'exerciseCode',
  'toolkitName',
  'sizingMonth',
  'center',
  'domain',
  'pl1',
  'pl2',
  'pl3Name',
  'deliveryHc',
  'rightSizingHc',
  'productionSupport',
  'capacityCreation',
  'submittedAt',
  'previousStepAt',
  'myCompletedAt',
  'aging',
])

export const APPROVAL_TEXT_SORT_COLUMNS = new Set([
  'exerciseCode',
  'toolkitName',
  'sizingMonth',
  'center',
  'domain',
  'pl1',
  'pl2',
  'pl3Name',
])

export type ApprovalQueueColumnOptions = {
  tab: ApprovalQueueTab
  onToolkitInfo?: (item: ApprovalQueueItem) => void
  sort?: ColumnSort | null
  onSort?: (id: string) => void
}

const columnHelper = createColumnHelper<ApprovalQueueItem>()

export function previousStepLabel(step?: string | null) {
  const value = step?.trim()
  if (!value || value === 'Submitted') return '—'
  return value
}

function displayOrDash(value: string | null | undefined) {
  return value && value.trim() ? value : '—'
}

function distinctJoined(values: string[] | null | undefined) {
  const items: string[] = []
  const seen = new Set<string>()
  for (const value of values ?? []) {
    const token = value?.trim()
    if (token && !seen.has(token)) {
      seen.add(token)
      items.push(token)
    }
  }
  return items.length ? items.join(', ') : '—'
}

export function createApprovalQueueColumns(
  options: ApprovalQueueColumnOptions,
): ColumnDef<ApprovalQueueItem>[] {
  const header = bindColumnSort(options, APPROVAL_SORT_COLUMNS)
  return [
    columnHelper.accessor('exerciseCode', {
      header: header('Exercise No', 'exerciseCode'),
      cell: ({ row }) => {
        const code = row.original.exerciseCode
        const reviewing = options.tab === AWAITING_REVIEW_TAB
        return h('span', { class: 'inline-flex flex-wrap items-center gap-1.5' }, [
          h(
            TableTextLink,
            {
              title: reviewing ? `Review ${code}` : `View ${code}`,
              to: {
                name: 'approver-review',
                params: { submissionId: row.original.submissionId },
                query: { tab: approvalQueueTabQuery(options.tab) },
              },
            },
            () => code,
          ),
          row.original.scopeChanged ? h(ScopeChangedBadge) : null,
        ])
      },
    }),
    columnHelper.display({
      id: 'toolkitName',
      header: header('Toolkit', 'toolkitName'),
      cell: ({ row }) =>
        h(ToolkitNameCell, {
          name: row.original.toolkitName || '—',
          canInfo: Boolean(row.original.exerciseId && row.original.toolkitName),
          onInfo: () => options.onToolkitInfo?.(row.original),
        }),
    }),
    columnHelper.accessor((row) => formatMonth(row.sizingMonth), {
      id: 'sizingMonth',
      header: header('Sizing Month', 'sizingMonth'),
    }),
    columnHelper.accessor((row) => formatInstantForCenter(row.submittedAt, row.center), {
      id: 'submittedAt',
      header: header('Submitted at', 'submittedAt'),
    }),
    columnHelper.accessor((row) => formatInstantForCenter(row.myCompletedAt, row.center), {
      id: 'myCompletedAt',
      header: header('Completed at', 'myCompletedAt'),
    }),
    columnHelper.accessor((row) => displayOrDash(row.center), {
      id: 'center',
      header: header('GBS Center', 'center'),
    }),
    columnHelper.accessor((row) => displayOrDash(row.domain), {
      id: 'domain',
      header: header('Domain', 'domain'),
    }),
    columnHelper.accessor((row) => displayOrDash(row.pl1), {
      id: 'pl1',
      header: header('PL1', 'pl1'),
    }),
    columnHelper.accessor((row) => displayOrDash(row.pl2), {
      id: 'pl2',
      header: header('PL2', 'pl2'),
    }),
    columnHelper.accessor((row) => displayOrDash(row.pl3Name), {
      id: 'pl3Name',
      header: header('PL3', 'pl3Name'),
    }),
    columnHelper.accessor((row) => distinctJoined(row.carriers), {
      id: 'carriers',
      header: 'Carrier',
    }),
    columnHelper.accessor((row) => distinctJoined(row.sites), {
      id: 'sites',
      header: 'GBS Site',
    }),
    columnHelper.accessor((row) => joinCommaTokens(row.customerCountries) || '—', {
      id: 'customerCountries',
      header: 'Customer Country',
    }),
    columnHelper.accessor((row) => displayOrDash(row.supervisor), {
      id: 'supervisor',
      header: 'Supervisor',
    }),
    columnHelper.accessor((row) => formatHc(row.deliveryHc), {
      id: 'deliveryHc',
      header: header('Delivery HC', 'deliveryHc'),
      meta: measureColumn,
    }),
    columnHelper.accessor((row) => formatMeasuredHc(row.rightSizingHc), {
      id: 'rightSizingHc',
      header: header('Right Sizing HC', 'rightSizingHc'),
      meta: measureColumn,
    }),
    columnHelper.accessor((row) => formatHc(row.productionSupport), {
      id: 'productionSupport',
      header: header('Production Support (FTE)', 'productionSupport'),
      meta: measureColumn,
    }),
    columnHelper.accessor((row) => formatMeasuredCapacity(row.rightSizingHc, row.capacityCreation), {
      id: 'capacityCreation',
      header: header('Capacity Creation (HC)', 'capacityCreation'),
      meta: measureColumn,
      cell: ({ row }) =>
        h(
          'span',
          {
            class: measuredCapacityTone(row.original.rightSizingHc, row.original.capacityCreation),
          },
          formatMeasuredCapacity(row.original.rightSizingHc, row.original.capacityCreation),
        ),
    }),
    columnHelper.accessor((row) => previousStepLabel(row.previousStep), {
      id: 'previousStep',
      header: 'Previous Step',
    }),
    columnHelper.accessor((row) => row.previousActor || '—', {
      id: 'previousActor',
      header: 'Previous Actor',
      cell: ({ row }) =>
        row.original.previousActorBy
          ? h(CreatedByText, { actor: row.original.previousActorBy })
          : (row.original.previousActor || '—'),
    }),
    columnHelper.accessor((row) => formatInstantForCenter(row.previousStepAt, row.center), {
      id: 'previousStepAt',
      header: header('Previous Step At', 'previousStepAt'),
    }),
    columnHelper.display({
      id: 'aging',
      header: header(withUnit('Aging', FieldUnit.days), 'aging'),
      meta: measureColumn,
      cell: ({ row }) => h(AgingBadge, { days: row.original.agingDays, fallbackZero: true }),
    }),
    columnHelper.display({
      id: 'myDecision',
      header: 'My Decision',
      cell: ({ row }) => h(ApprovalDecisionBadge, { decision: row.original.myDecision }),
    }),
    columnHelper.accessor((row) => row.completedStep || '—', {
      id: 'completedStep',
      header: 'Completed Step',
    }),
    columnHelper.display({
      id: 'actedBy',
      header: 'Handler',
      cell: ({ row }) =>
        row.original.actedBy
          ? h(CreatedByText, { actor: row.original.actedBy })
          : '—',
    }),
  ] as ColumnDef<ApprovalQueueItem>[]
}

export function approvalQueueVisibility(tab: ApprovalQueueTab) {
  const awaiting = tab === AWAITING_REVIEW_TAB
  return {
    submittedAt: awaiting,
    myCompletedAt: !awaiting,
    previousStep: awaiting,
    previousActor: awaiting,
    previousStepAt: awaiting,
    aging: awaiting,
    myDecision: !awaiting,
    completedStep: !awaiting,
    actedBy: !awaiting,
  }
}
