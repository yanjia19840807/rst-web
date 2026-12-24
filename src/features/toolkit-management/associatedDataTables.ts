import { createColumnHelper, type ColumnDef } from '@tanstack/vue-table'

import { bindColumnSort, compareSorted, type ColumnSort } from '@/components/ui/data-table/columnSort'
import '@/components/ui/data-table/types'
import {
  formatNumber,
  formatPercent,
} from '@/features/exercise-management/components/associated-data/adTypes'
import type { Holiday, SupportItem } from '@/features/exercise-management/types/associatedData'
import { FieldUnit, withUnit } from '@/features/exercise-management/fieldUnits'
import { holidayTypeLabel } from '@/features/exercise-management/weekendCodes'
import { formatCivilDate, formatCivilDateTime, formatMonth } from '@/lib/datetime'

import type { ToolkitDailyVolume, ToolkitMonthlyVolume, ToolkitSlotVolume } from './types'

export const SUPPORT_SORT_COLUMNS = new Set([
  'category',
  'activity',
  'frequencyCode',
  'volume',
  'unitOfMeasure',
  'workloadPerUnitMinutes',
  'workloadPerYearHours',
  'supportFte',
  'comments',
])

export const SUPPORT_TEXT_SORT_COLUMNS = new Set([
  'category',
  'activity',
  'frequencyCode',
  'unitOfMeasure',
  'comments',
])

const supportHelper = createColumnHelper<SupportItem>()
const calendarHelper = createColumnHelper<Holiday>()
const monthlyHelper = createColumnHelper<ToolkitMonthlyVolume>()
const dailyHelper = createColumnHelper<ToolkitDailyVolume>()
const slotHelper = createColumnHelper<ToolkitSlotVolume>()

function ratioLabel(value: number | null | undefined) {
  return value == null ? '—' : formatPercent(value)
}

export function slicePage<T>(rows: readonly T[], page: number, pageSize: number) {
  const start = (page - 1) * pageSize
  return rows.slice(start, start + pageSize)
}

export function clampPage(page: number, total: number, pageSize: number) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize) || 1)
  return Math.min(Math.max(1, page), totalPages)
}

export function sortSupportRows(rows: readonly SupportItem[], sort: ColumnSort | null) {
  const copy = [...rows]
  if (!sort) {
    return copy.sort(
      (left, right) =>
        left.category.localeCompare(right.category) || left.activity.localeCompare(right.activity),
    )
  }
  return copy.sort((left, right) =>
    compareSorted(supportSortValue(left, sort.id), supportSortValue(right, sort.id), sort.direction),
  )
}

function supportSortValue(row: SupportItem, id: string) {
  switch (id) {
    case 'category':
      return row.category
    case 'activity':
      return row.activity
    case 'frequencyCode':
      return row.frequencyCode
    case 'volume':
      return row.volume
    case 'unitOfMeasure':
      return row.unitOfMeasure
    case 'workloadPerUnitMinutes':
      return row.workloadPerUnitMinutes
    case 'workloadPerYearHours':
      return row.workloadPerYearHours
    case 'supportFte':
      return row.supportFte
    case 'comments':
      return row.comments
    default:
      return null
  }
}

export function createSupportColumns(options: {
  sort?: ColumnSort | null
  onSort?: (id: string) => void
}): ColumnDef<SupportItem>[] {
  const header = bindColumnSort(options, SUPPORT_SORT_COLUMNS)
  return [
    supportHelper.accessor((row) => row.category || '—', {
      id: 'category',
      header: header('Category', 'category'),
    }),
    supportHelper.accessor((row) => row.activity || '—', {
      id: 'activity',
      header: header('Activity', 'activity'),
    }),
    supportHelper.accessor((row) => row.frequencyCode || '—', {
      id: 'frequencyCode',
      header: header('Frequency', 'frequencyCode'),
    }),
    supportHelper.accessor((row) => formatNumber(row.volume, 2), {
      id: 'volume',
      header: header('Volume', 'volume'),
      meta: { headerClass: 'text-right', cellClass: 'text-right' },
    }),
    supportHelper.accessor((row) => row.unitOfMeasure || '—', {
      id: 'unitOfMeasure',
      header: header('UOM', 'unitOfMeasure'),
    }),
    supportHelper.accessor((row) => formatNumber(row.workloadPerUnitMinutes, 2), {
      id: 'workloadPerUnitMinutes',
      header: header('Mins / unit', 'workloadPerUnitMinutes'),
      meta: { headerClass: 'text-right', cellClass: 'text-right' },
    }),
    supportHelper.accessor((row) => formatNumber(row.workloadPerYearHours, 2), {
      id: 'workloadPerYearHours',
      header: header('Hours / year', 'workloadPerYearHours'),
      meta: { headerClass: 'text-right', cellClass: 'text-right' },
    }),
    supportHelper.accessor((row) => formatNumber(row.supportFte, 2), {
      id: 'supportFte',
      header: header('FTE', 'supportFte'),
      meta: { headerClass: 'text-right', cellClass: 'text-right' },
    }),
    supportHelper.accessor((row) => row.comments || '—', {
      id: 'comments',
      header: header('Comments', 'comments'),
    }),
  ] as ColumnDef<SupportItem>[]
}

export function createCalendarColumns(): ColumnDef<Holiday>[] {
  return [
    calendarHelper.accessor((row) => formatCivilDate(row.holidayDate), {
      id: 'holidayDate',
      header: 'Date',
    }),
    calendarHelper.accessor((row) => row.holidayName || '—', {
      id: 'holidayName',
      header: 'Name',
    }),
    calendarHelper.accessor((row) => holidayTypeLabel(row.holidayType), {
      id: 'holidayType',
      header: 'Type',
    }),
  ] as ColumnDef<Holiday>[]
}

export function createMonthlyVolumeColumns(): ColumnDef<ToolkitMonthlyVolume>[] {
  return [
    monthlyHelper.accessor((row) => formatMonth(row.month), {
      id: 'month',
      header: 'Month',
    }),
    monthlyHelper.accessor((row) => formatNumber(row.actualVolume, 2), {
      id: 'actualVolume',
      header: withUnit('Actual volume', FieldUnit.transactions),
      meta: { headerClass: 'text-right', cellClass: 'text-right' },
    }),
    monthlyHelper.accessor((row) => ratioLabel(row.commercialRatio), {
      id: 'commercialRatio',
      header: 'Commercial ratio',
      meta: { headerClass: 'text-right', cellClass: 'text-right' },
    }),
  ] as ColumnDef<ToolkitMonthlyVolume>[]
}

export function createDailyVolumeColumns(): ColumnDef<ToolkitDailyVolume>[] {
  return [
    dailyHelper.accessor((row) => formatCivilDate(row.volumeDate), {
      id: 'volumeDate',
      header: 'Date',
    }),
    dailyHelper.accessor((row) => formatNumber(row.actualVolume, 2), {
      id: 'actualVolume',
      header: withUnit('Actual volume', FieldUnit.transactions),
      meta: { headerClass: 'text-right', cellClass: 'text-right' },
    }),
    dailyHelper.accessor((row) => ratioLabel(row.dailyAdjustmentRatio), {
      id: 'dailyAdjustmentRatio',
      header: 'Daily adjustment',
      meta: { headerClass: 'text-right', cellClass: 'text-right' },
    }),
  ] as ColumnDef<ToolkitDailyVolume>[]
}

export function createSlotVolumeColumns(): ColumnDef<ToolkitSlotVolume>[] {
  return [
    slotHelper.accessor((row) => formatCivilDateTime(row.slotStartAt), {
      id: 'slotStartAt',
      header: 'Slot start',
    }),
    slotHelper.accessor((row) => formatCivilDateTime(row.slotEndAt), {
      id: 'slotEndAt',
      header: 'Slot end',
    }),
    slotHelper.accessor((row) => formatNumber(row.actualVolume, 2), {
      id: 'actualVolume',
      header: withUnit('Actual volume', FieldUnit.transactions),
      meta: { headerClass: 'text-right', cellClass: 'text-right' },
    }),
  ] as ColumnDef<ToolkitSlotVolume>[]
}
