<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import ListLoading from '@/components/ListLoading.vue'
import TabStrip from '@/components/TabStrip.vue'
import TablePager from '@/components/TablePager.vue'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { COLUMN_LAYOUT } from '@/components/ui/data-table/columnSizingStorage'
import { nextColumnSort, type ColumnSort } from '@/components/ui/data-table/columnSort'
import { DataTable } from '@/components/ui/data-table'
import AdMetric from '@/features/exercise-management/components/associated-data/AdMetric.vue'
import AdTeamSetupEditor from '@/features/exercise-management/components/associated-data/AdTeamSetupEditor.vue'
import { AD_METRIC_HINTS } from '@/features/exercise-management/components/associated-data/adMetricHints'
import { formatNumber } from '@/features/exercise-management/components/associated-data/adTypes'
import { sumSupportFte } from '@/features/exercise-management/components/associated-data/supportOptions'
import { FieldUnit, withUnit } from '@/features/exercise-management/fieldUnits'
import { countHolidayTypes } from '@/features/exercise-management/weekendCodes'
import { formatCivilDate, formatCivilDateTime, formatMonth } from '@/lib/datetime'

import {
  SUPPORT_TEXT_SORT_COLUMNS,
  clampPage,
  createCalendarColumns,
  createDailyVolumeColumns,
  createMonthlyVolumeColumns,
  createSlotVolumeColumns,
  createSupportColumns,
  slicePage,
  sortSupportRows,
} from '../associatedDataTables'
import type { ToolkitLatestState } from '../types'

const props = defineProps<{
  latest: ToolkitLatestState | null
  loading?: boolean
}>()

const tabs = [
  { key: 'team', label: 'Team Setup' },
  { key: 'support', label: 'Production Support' },
  { key: 'calendar', label: 'Calendar' },
  { key: 'volume', label: 'Volume Input' },
] as const
const activeTab = ref<(typeof tabs)[number]['key']>('team')
const volumeTabs = [
  { key: 'monthly', label: 'Monthly' },
  { key: 'daily', label: 'Daily' },
  { key: 'slot', label: 'Per-slot' },
] as const
const volumeTab = ref<(typeof volumeTabs)[number]['key']>('monthly')

const teamSetup = computed(() => props.latest?.teamSetup ?? null)
const support = computed(() => props.latest?.support ?? [])
const holidays = computed(() => props.latest?.holidays ?? [])
const monthly = computed(() => props.latest?.monthlyVolumes ?? [])
const daily = computed(() => props.latest?.dailyVolumes ?? [])
const slot = computed(() => props.latest?.slotVolumes ?? [])
const supportFte = computed(() => sumSupportFte(support.value))
const supportAnnualHours = computed(() => {
  if (!support.value.length) return null
  return support.value.reduce((sum, item) => sum + (Number(item.workloadPerYearHours) || 0), 0)
})
const holidayCounts = computed(() => countHolidayTypes(holidays.value))
const sourceMonth = computed(() => props.latest?.sourceExercise?.sizingMonth ?? null)
const monthlyPeriod = computed(() => {
  const from = props.latest?.volumeSummary.monthlyFrom
  const to = props.latest?.volumeSummary.monthlyTo
  return from ? `${formatMonth(from)} – ${formatMonth(to)}` : '—'
})
const dailyPeriod = computed(() => {
  const from = props.latest?.volumeSummary.dailyFrom
  const to = props.latest?.volumeSummary.dailyTo
  return from ? `${formatCivilDate(from)} – ${formatCivilDate(to)}` : '—'
})
const slotPeriod = computed(() => {
  if (!sortedSlot.value.length) return '—'
  const first = sortedSlot.value[0]?.slotStartAt
  const last = sortedSlot.value[sortedSlot.value.length - 1]?.slotEndAt
  return first && last ? `${formatCivilDateTime(first)} – ${formatCivilDateTime(last)}` : '—'
})

const supportSort = ref<ColumnSort | null>(null)
const supportPage = ref(1)
const supportPageSize = ref(10)
const calendarPage = ref(1)
const calendarPageSize = ref(10)
const monthlyPage = ref(1)
const monthlyPageSize = ref(10)
const dailyPage = ref(1)
const dailyPageSize = ref(10)
const slotPage = ref(1)
const slotPageSize = ref(10)

const sortedSupport = computed(() => sortSupportRows(support.value, supportSort.value))
const sortedHolidays = computed(() =>
  [...holidays.value].sort((left, right) => left.holidayDate.localeCompare(right.holidayDate)),
)
const sortedMonthly = computed(() =>
  [...monthly.value].sort((left, right) => left.month.localeCompare(right.month)),
)
const sortedDaily = computed(() =>
  [...daily.value].sort((left, right) => left.volumeDate.localeCompare(right.volumeDate)),
)
const sortedSlot = computed(() =>
  [...slot.value].sort((left, right) => left.slotStartAt.localeCompare(right.slotStartAt)),
)

const pagedSupport = computed(() =>
  slicePage(sortedSupport.value, supportPage.value, supportPageSize.value),
)
const pagedHolidays = computed(() =>
  slicePage(sortedHolidays.value, calendarPage.value, calendarPageSize.value),
)
const pagedMonthly = computed(() =>
  slicePage(sortedMonthly.value, monthlyPage.value, monthlyPageSize.value),
)
const pagedDaily = computed(() =>
  slicePage(sortedDaily.value, dailyPage.value, dailyPageSize.value),
)
const pagedSlot = computed(() => slicePage(sortedSlot.value, slotPage.value, slotPageSize.value))

const supportColumns = computed(() =>
  createSupportColumns({
    sort: supportSort.value,
    onSort: toggleSupportSort,
  }),
)
const calendarColumns = createCalendarColumns()
const monthlyColumns = createMonthlyVolumeColumns()
const dailyColumns = createDailyVolumeColumns()
const slotColumns = createSlotVolumeColumns()

function toggleSupportSort(id: string) {
  supportSort.value = nextColumnSort(supportSort.value, id, SUPPORT_TEXT_SORT_COLUMNS)
  supportPage.value = 1
}

watch(activeTab, () => {
  supportPage.value = 1
  calendarPage.value = 1
  monthlyPage.value = 1
  dailyPage.value = 1
  slotPage.value = 1
})

watch(
  () =>
    [
      sortedSupport.value.length,
      supportPageSize.value,
      sortedHolidays.value.length,
      calendarPageSize.value,
      sortedMonthly.value.length,
      monthlyPageSize.value,
      sortedDaily.value.length,
      dailyPageSize.value,
      sortedSlot.value.length,
      slotPageSize.value,
    ] as const,
  () => {
    supportPage.value = clampPage(
      supportPage.value,
      sortedSupport.value.length,
      supportPageSize.value,
    )
    calendarPage.value = clampPage(
      calendarPage.value,
      sortedHolidays.value.length,
      calendarPageSize.value,
    )
    monthlyPage.value = clampPage(
      monthlyPage.value,
      sortedMonthly.value.length,
      monthlyPageSize.value,
    )
    dailyPage.value = clampPage(dailyPage.value, sortedDaily.value.length, dailyPageSize.value)
    slotPage.value = clampPage(slotPage.value, sortedSlot.value.length, slotPageSize.value)
  },
)
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle class="text-base">Associated Data</CardTitle>
      <p class="mt-1 text-xs text-muted-foreground">
        Latest approved Toolkit state. New Exercises copy Team Setup, Production Support, and
        Calendar from here, and pre-fill Volume from Toolkit history.
      </p>
      <p v-if="latest?.sourceExercise" class="mt-1 text-xs text-muted-foreground">
        Last written back from {{ latest.sourceExercise.exerciseCode }}
        · {{ formatMonth(latest.sourceExercise.sizingMonth) }}.
      </p>
    </CardHeader>

    <TabStrip
      class="px-4"
      :tabs="tabs"
      :model-value="activeTab"
      @update:model-value="activeTab = $event"
    />

    <CardContent>
      <ListLoading v-if="loading" />

      <AdTeamSetupEditor
        v-else-if="activeTab === 'team' && teamSetup"
        :model-value="teamSetup"
        :sizing-month="sourceMonth"
        :support-fte="supportFte"
        audience="toolkit"
        read-only
      />
      <div v-else-if="activeTab === 'team'" class="grid gap-3">
        <div class="grid gap-3 sm:grid-cols-2">
          <AdMetric
            :label="withUnit('Production support', FieldUnit.fte)"
            :value="supportFte != null ? formatNumber(supportFte, 2) : '—'"
            :hint="AD_METRIC_HINTS.productionSupportFte"
          />
          <AdMetric
            :label="withUnit('Working days', FieldUnit.days)"
            value="—"
            :hint="AD_METRIC_HINTS.workingDays"
          />
        </div>
        <div
          class="flex h-24 items-center justify-center rounded-md border text-center text-sm text-muted-foreground"
        >
          No Team Setup yet.
        </div>
      </div>

      <div v-else-if="activeTab === 'support'" class="grid gap-3">
        <div class="grid gap-3 sm:grid-cols-3">
          <AdMetric
            :label="withUnit('Total support', FieldUnit.fte)"
            :value="supportFte != null ? formatNumber(supportFte, 2) : '—'"
            :hint="AD_METRIC_HINTS.productionSupportFte"
          />
          <AdMetric
            :label="withUnit('Annual support hours', FieldUnit.hours)"
            :value="supportAnnualHours != null ? formatNumber(supportAnnualHours, 2) : '—'"
            :hint="AD_METRIC_HINTS.annualSupportHours"
          />
          <AdMetric
            label="Rows"
            :value="formatNumber(support.length)"
            hint="Workload registry rows"
          />
        </div>
        <DataTable
          resizable
          :column-layout-key="COLUMN_LAYOUT.toolkitAssociatedSupport"
          :columns="supportColumns"
          :data="pagedSupport"
          empty-text="No Production Support rows."
          table-class="min-w-[1080px]"
          :get-row-id="(row) => row.id"
        />
        <TablePager
          :total="sortedSupport.length"
          :page="supportPage"
          :page-size="supportPageSize"
          label="rows"
          @update:page="supportPage = $event"
          @update:page-size="
            (size) => {
              supportPageSize = size
              supportPage = 1
            }
          "
        />
      </div>

      <div v-else-if="activeTab === 'calendar'" class="grid gap-3">
        <div class="grid gap-3 sm:grid-cols-3">
          <AdMetric
            :label="withUnit('Holiday / Weekend days', FieldUnit.days)"
            :value="formatNumber(holidayCounts.rest)"
            :hint="AD_METRIC_HINTS.holidayWeekendDays"
          />
          <AdMetric
            :label="withUnit('Makeup (Normal) days', FieldUnit.days)"
            :value="formatNumber(holidayCounts.makeup)"
            :hint="AD_METRIC_HINTS.makeupDays"
          />
          <AdMetric
            label="Listed dates"
            :value="formatNumber(holidayCounts.total)"
            hint="Rows in this calendar"
          />
        </div>
        <DataTable
          resizable
          :column-layout-key="COLUMN_LAYOUT.toolkitAssociatedCalendar"
          :columns="calendarColumns"
          :data="pagedHolidays"
          empty-text="No Calendar rows."
          :get-row-id="(row) => row.id"
        />
        <TablePager
          :total="sortedHolidays.length"
          :page="calendarPage"
          :page-size="calendarPageSize"
          label="days"
          @update:page="calendarPage = $event"
          @update:page-size="
            (size) => {
              calendarPageSize = size
              calendarPage = 1
            }
          "
        />
      </div>

      <div v-else-if="activeTab === 'volume'" class="grid gap-4">
        <p class="text-xs text-muted-foreground">
          Canonical Toolkit volume written back from approved Exercises.
        </p>
        <TabStrip
          :tabs="volumeTabs"
          :model-value="volumeTab"
          @update:model-value="volumeTab = $event"
        />

        <div v-if="volumeTab === 'monthly'" class="grid gap-2">
          <div class="grid gap-3 sm:grid-cols-2">
            <AdMetric
              label="Months"
              :value="formatNumber(latest?.volumeSummary.monthlyCount ?? 0)"
              hint="Canonical monthly rows"
            />
            <AdMetric label="Month period" :value="monthlyPeriod" hint="First to last month" />
          </div>
          <DataTable
            resizable
            :column-layout-key="COLUMN_LAYOUT.toolkitAssociatedMonthlyVolume"
            :columns="monthlyColumns"
            :data="pagedMonthly"
            empty-text="No monthly volume yet."
            :get-row-id="(row) => row.month"
          />
          <TablePager
            :total="sortedMonthly.length"
            :page="monthlyPage"
            :page-size="monthlyPageSize"
            label="months"
            @update:page="monthlyPage = $event"
            @update:page-size="
              (size) => {
                monthlyPageSize = size
                monthlyPage = 1
              }
            "
          />
        </div>

        <div v-else-if="volumeTab === 'daily'" class="grid gap-2">
          <div class="grid gap-3 sm:grid-cols-2">
            <AdMetric
              label="Days"
              :value="formatNumber(latest?.volumeSummary.dailyCount ?? 0)"
              hint="Canonical daily rows"
            />
            <AdMetric label="Daily period" :value="dailyPeriod" hint="First to last date" />
          </div>
          <DataTable
            resizable
            :column-layout-key="COLUMN_LAYOUT.toolkitAssociatedDailyVolume"
            :columns="dailyColumns"
            :data="pagedDaily"
            empty-text="No daily volume yet."
            :get-row-id="(row) => row.volumeDate"
          />
          <TablePager
            :total="sortedDaily.length"
            :page="dailyPage"
            :page-size="dailyPageSize"
            label="days"
            @update:page="dailyPage = $event"
            @update:page-size="
              (size) => {
                dailyPageSize = size
                dailyPage = 1
              }
            "
          />
        </div>

        <div v-else class="grid gap-2">
          <div class="grid gap-3 sm:grid-cols-2">
            <AdMetric
              label="Slots"
              :value="formatNumber(sortedSlot.length)"
              hint="Canonical slot rows"
            />
            <AdMetric label="Slot period" :value="slotPeriod" hint="First start to last end" />
          </div>
          <DataTable
            resizable
            :column-layout-key="COLUMN_LAYOUT.toolkitAssociatedSlotVolume"
            :columns="slotColumns"
            :data="pagedSlot"
            empty-text="No slot volume yet."
            :get-row-id="(row) => row.slotStartAt"
          />
          <TablePager
            :total="sortedSlot.length"
            :page="slotPage"
            :page-size="slotPageSize"
            label="slots"
            @update:page="slotPage = $event"
            @update:page-size="
              (size) => {
                slotPageSize = size
                slotPage = 1
              }
            "
          />
        </div>
      </div>
    </CardContent>
  </Card>
</template>
