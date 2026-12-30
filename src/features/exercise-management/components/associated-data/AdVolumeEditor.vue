<script setup lang="ts">
import { Info, TriangleAlert } from '@lucide/vue'
import { toTypedSchema } from '@vee-validate/zod'
import { computed, ref, watch } from 'vue'
import { useForm } from 'vee-validate'
import { toast } from 'vue-sonner'

import ConfirmDialog from '@/components/ConfirmDialog.vue'
import ReadOnlyField from '@/components/ReadOnlyField.vue'
import TableTextLink from '@/components/TableTextLink.vue'
import TabStrip from '@/components/TabStrip.vue'
import TablePager from '@/components/TablePager.vue'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  dailyHistoryWarning,
  monthlyDailyMismatchWarning,
  monthlyHistoryWarning,
  monthlyOutlierWarning,
} from '../../forecastHints'
import { Button } from '@/components/ui/button'
import { DatePicker } from '@/components/ui/date-picker'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { MonthPicker } from '@/components/ui/month-picker'
import { NativeSelect } from '@/components/ui/native-select'
import { NumberFieldControl } from '@/components/ui/number-field'
import { fieldErrors } from '@/lib/fieldErrors'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

import { showOperationNotices } from '@/composables/useOperationNotices'
import { formatCivilDate } from '@/lib/datetime'

import { exerciseApi } from '../../api'
import { useExerciseAssociatedDataMutations } from '../../api/mutations'
import { useToolkitVolumePointsQuery } from '../../api/queries'
import { triggerDownload } from '../../downloadBlob'
import { useBeforeAssociatedDataWrite } from '../../composables/useAssociatedDataSaveGuard'
import { formErrorText } from '../../formErrorText'
import {
  addDaysIso,
  dailyTrainDates,
  deriveSlotPeriodLabel,
  shiftYearMonth,
  volumeDailyHint,
  volumeMonthlyHint,
  volumeSlotHint,
} from '../../periodWindows'
import {
  dailyVolumeContextIssue,
  dailyVolumeRowSchema,
  emptyDailyVolumeRow,
  emptyMonthlyVolumeRow,
  emptySlotVolumeRow,
  monthlyVolumeContextIssue,
  monthlyVolumeRowSchema,
  slotVolumeRowSchema,
  type DailyVolumeRowValues,
  type MonthlyVolumeRowValues,
  type SlotVolumeRowValues,
} from '../../schemas/volume'
import { FieldUnit, withUnit } from '../../fieldUnits'
import { slotPeriodSchema } from '../../schemas/exercisePeriods'
import type {
  DailyVolume,
  DailyVolumeRequest,
  MonthlyVolume,
  MonthlyVolumeRequest,
  SlotImportPreview,
  VolumeSeriesImportPreview,
  SlotVolume,
  SlotVolumeRequest,
} from '../../types'
import { formatImportKeyList } from '../../importPreviewKeys'
import { formatNumber, formatPercent, numOrNull, percentToRatio, ratioToPercent } from './adTypes'
import AdMetric from './AdMetric.vue'
import { AD_METRIC_HINTS } from './adMetricHints'

type VolumeTab = 'monthly' | 'daily' | 'slot'
type BusyAction = 'template' | 'export' | 'import' | 'save' | 'delete' | 'period' | 'clear-period'

type DraftMonthly = {
  key: string
  month: string
  actualVolume: number | null
  commercialRatio: number | null
}

type DraftDaily = {
  key: string
  volumeDate: string
  actualVolume: number | null
  dailyAdjustmentRatio: number | null
}

const props = defineProps<{
  exerciseId: string
  sizingMonth: string
  slotStartDate: string | null
  slotWeeks: number | null
  monthly: MonthlyVolume[]
  daily: DailyVolume[]
  slot: SlotVolume[]
  readOnly?: boolean
}>()

const emit = defineEmits<{
  'update:monthly': [value: MonthlyVolume[]]
  'update:daily': [value: DailyVolume[]]
  'update:slot': [value: SlotVolume[]]
}>()

const {
  putMonthlyVolumes,
  putDailyVolumes,
  putSlotVolumes,
  updateSlotPeriod,
  clearSlotPeriod,
  importMonthlyVolumes,
  importDailyVolumes,
  previewMonthlyImport,
  previewDailyImport,
  previewSlotImport,
  importSlotVolumes,
} = useExerciseAssociatedDataMutations()
const beforeAssociatedDataWrite = useBeforeAssociatedDataWrite()

const tab = ref<VolumeTab>('monthly')
const page = ref(1)
const pageSize = ref(10)
const busyAction = ref<BusyAction | null>(null)
const busy = computed(() => busyAction.value != null)

const monthDrafts = ref<DraftMonthly[]>([])
const dayDrafts = ref<DraftDaily[]>([])
const slotDrafts = ref<SlotVolumeRequest[]>([])

const editKey = ref<string | null>(null)
const slotEditingIndex = ref<number | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const draftSlotStartDate = ref(props.slotStartDate ?? '')
const draftSlotWeeks = ref<number | ''>(props.slotWeeks ?? '')
const confirmPeriodOpen = ref(false)
const confirmClearPeriodOpen = ref(false)
const confirmSlotImportOpen = ref(false)
const pendingSlotFile = ref<File | null>(null)
const slotImportPreview = ref<SlotImportPreview | null>(null)
const confirmSeriesImportOpen = ref(false)
const pendingSeriesFile = ref<File | null>(null)
const pendingSeriesGrain = ref<'monthly' | 'daily' | null>(null)
const seriesImportPreview = ref<VolumeSeriesImportPreview | null>(null)
const exportOpen = ref(false)
const templateOpen = ref(false)

function sumActualVolume(rows: ReadonlyArray<{ actualVolume: number | null }>) {
  if (!rows.length) return null
  return rows.reduce((sum, row) => sum + Number(row.actualVolume ?? 0), 0)
}

const volumeMetric = computed(() => {
  if (tab.value === 'monthly') {
    return {
      label: withUnit('Month volume', FieldUnit.transactions),
      value: monthDrafts.value.length ? formatNumber(sumActualVolume(monthDrafts.value), 2) : '—',
      hint: AD_METRIC_HINTS.monthVolume,
    }
  }
  if (tab.value === 'daily') {
    return {
      label: withUnit('Daily volume', FieldUnit.transactions),
      value: dayDrafts.value.length ? formatNumber(sumActualVolume(dayDrafts.value), 2) : '—',
      hint: AD_METRIC_HINTS.dailyVolume,
    }
  }
  return {
    label: withUnit('Slot volume', FieldUnit.transactions),
    value: slotDrafts.value.length ? formatNumber(sumActualVolume(slotDrafts.value), 2) : '—',
    hint: AD_METRIC_HINTS.slotVolume,
  }
})

const periodSet = computed(() => Boolean(props.slotStartDate && props.slotWeeks))
const periodReady = computed(() => Boolean(draftSlotStartDate.value && draftSlotWeeks.value))
const slotWeeksLabel = computed(() => {
  const weeks = props.slotWeeks
  return weeks != null && weeks >= 1 ? String(weeks) : '—'
})

const monthlyForm = useForm<MonthlyVolumeRowValues>({
  validationSchema: toTypedSchema(monthlyVolumeRowSchema),
  initialValues: emptyMonthlyVolumeRow(),
  validateOnMount: false,
})
const [month] = monthlyForm.defineField('month')
const [monthlyActualVolume] = monthlyForm.defineField('actualVolume')
const [commercialRatio] = monthlyForm.defineField('commercialRatio')
const monthlyErrors = monthlyForm.errors
const RATIO_PERCENT_MIN = -100
const commercialPercent = computed({
  get: () => ratioToPercent(monthlyForm.values.commercialRatio ?? 0),
  set: (value: number | null) => {
    commercialRatio.value = percentToRatio(value) ?? 0
  },
})

const dailyForm = useForm<DailyVolumeRowValues>({
  validationSchema: toTypedSchema(dailyVolumeRowSchema),
  initialValues: emptyDailyVolumeRow(),
  validateOnMount: false,
})
const [volumeDate] = dailyForm.defineField('volumeDate')
const [dailyActualVolume] = dailyForm.defineField('actualVolume')
const [dailyAdjustmentRatio] = dailyForm.defineField('dailyAdjustmentRatio')
const dailyErrors = dailyForm.errors
const dailyAdjPercent = computed({
  get: () => ratioToPercent(dailyForm.values.dailyAdjustmentRatio ?? 0),
  set: (value: number | null) => {
    dailyAdjustmentRatio.value = percentToRatio(value) ?? 0
  },
})

const slotForm = useForm<SlotVolumeRowValues>({
  validationSchema: toTypedSchema(slotVolumeRowSchema),
  initialValues: emptySlotVolumeRow(),
  validateOnMount: false,
})
const [slotActualVolume] = slotForm.defineField('actualVolume')
const slotErrors = slotForm.errors

const toolkitPointsQuery = useToolkitVolumePointsQuery(() => props.exerciseId)
const toolkitMonthMap = computed(() => {
  const map = new Map<string, number>()
  for (const row of toolkitPointsQuery.data.value?.monthly ?? []) {
    map.set(row.month, row.actualVolume)
  }
  return map
})
const toolkitDayMap = computed(() => {
  const map = new Map<string, number>()
  for (const row of toolkitPointsQuery.data.value?.daily ?? []) {
    map.set(row.volumeDate, row.actualVolume)
  }
  return map
})

const sizingMonthEnd = computed(() => {
  const dates = dailyTrainDates(props.sizingMonth)
  return dates[dates.length - 1] ?? `${props.sizingMonth}-28`
})

watch(
  () => [props.monthly, props.daily, props.slot] as const,
  ([m, d, s]) => {
    const keepEdit = editKey.value?.startsWith('new-') ? editKey.value : null
    const pendingMonths = keepEdit
      ? monthDrafts.value.filter((row) => row.key === keepEdit)
      : []
    const pendingDays = keepEdit
      ? dayDrafts.value.filter((row) => row.key === keepEdit)
      : []

    monthDrafts.value = m.map((row) => ({
      key: row.month,
      month: row.month,
      actualVolume: row.actualVolume,
      commercialRatio: row.commercialRatio ?? 0,
    }))
    dayDrafts.value = d.map((row) => ({
      key: row.volumeDate,
      volumeDate: row.volumeDate,
      actualVolume: row.actualVolume,
      dailyAdjustmentRatio: row.dailyAdjustmentRatio ?? 0,
    }))
    slotDrafts.value = s.map((row) => ({
      slotStartAt: row.slotStartAt,
      slotEndAt: row.slotEndAt,
      actualVolume: row.actualVolume,
    }))

    if (keepEdit && pendingMonths.length) {
      monthDrafts.value = [...pendingMonths, ...monthDrafts.value]
      editKey.value = keepEdit
    } else if (keepEdit && pendingDays.length) {
      dayDrafts.value = [...pendingDays, ...dayDrafts.value]
      editKey.value = keepEdit
    } else {
      editKey.value = null
    }
    slotEditingIndex.value = null
  },
  { immediate: true, deep: true },
)

watch(tab, () => {
  cancelEdit()
  page.value = 1
  slotEditingIndex.value = null
})

watch(month, (value) => {
  if (!editKey.value || tab.value !== 'monthly' || monthlyActualVolume.value != null) return
  const seeded = toolkitMonthMap.value.get(value ?? '')
  if (seeded != null) monthlyActualVolume.value = seeded
})

watch(volumeDate, (value) => {
  if (!editKey.value || tab.value !== 'daily' || dailyActualVolume.value != null) return
  const seeded = toolkitDayMap.value.get(value ?? '')
  if (seeded != null) dailyActualVolume.value = seeded
})

const sortedMonths = computed(() =>
  [...monthDrafts.value].sort((a, b) => compareDraft(a.key, a.month, b.key, b.month)),
)
const sortedDays = computed(() =>
  [...dayDrafts.value].sort((a, b) => compareDraft(a.key, a.volumeDate, b.key, b.volumeDate)),
)
const indexedSlots = computed(() => slotDrafts.value.map((row, index) => ({ row, index })))

const pagedMonths = computed(() => slicePage(sortedMonths.value, page.value, pageSize.value))
const pagedDays = computed(() => slicePage(sortedDays.value, page.value, pageSize.value))
const pagedSlot = computed(() => slicePage(indexedSlots.value, page.value, pageSize.value))

const currentTotal = computed(() => {
  if (tab.value === 'monthly') return sortedMonths.value.length
  if (tab.value === 'daily') return sortedDays.value.length
  return slotDrafts.value.length
})

const volumeHint = computed(() => {
  if (tab.value === 'monthly') return volumeMonthlyHint(props.sizingMonth)
  if (tab.value === 'daily') return volumeDailyHint(props.sizingMonth)
  return volumeSlotHint(props.slotStartDate, props.slotWeeks)
})

const volumeWarnings = computed(() => {
  const monthlyRows = props.monthly.map((row) => ({
    month: String(row.month).slice(0, 7),
    actualVolume: row.actualVolume,
  }))
  const dailyRows = props.daily.map((row) => ({
    volumeDate: row.volumeDate,
    actualVolume: row.actualVolume,
  }))
  const warnings: string[] = []
  if (tab.value === 'monthly') {
    const history = monthlyHistoryWarning(monthlyRows)
    const outlier = monthlyOutlierWarning(monthlyRows)
    const mismatch = monthlyDailyMismatchWarning(monthlyRows, dailyRows)
    if (history) warnings.push(history)
    if (outlier) warnings.push(outlier)
    if (mismatch) warnings.push(mismatch)
  }
  if (tab.value === 'daily') {
    const history = dailyHistoryWarning(dailyRows)
    const mismatch = monthlyDailyMismatchWarning(monthlyRows, dailyRows)
    if (history) warnings.push(history)
    if (mismatch) warnings.push(mismatch)
  }
  return warnings
})

function comparePeriod(a: string, b: string) {
  if (!a && !b) return 0
  if (!a) return 1
  if (!b) return -1
  return a.localeCompare(b)
}

function compareDraft(aKey: string, aPeriod: string, bKey: string, bPeriod: string) {
  const aNew = aKey.startsWith('new-')
  const bNew = bKey.startsWith('new-')
  if (aNew !== bNew) return aNew ? -1 : 1
  return comparePeriod(aPeriod, bPeriod)
}

function confirmedMonths() {
  return [...monthDrafts.value]
    .filter((row) => !row.key.startsWith('new-') && /^\d{4}-\d{2}$/.test(row.month))
    .sort((a, b) => a.month.localeCompare(b.month))
}

function confirmedDays() {
  return [...dayDrafts.value]
    .filter((row) => !row.key.startsWith('new-') && /^\d{4}-\d{2}-\d{2}$/.test(row.volumeDate))
    .sort((a, b) => a.volumeDate.localeCompare(b.volumeDate))
}

function canDeleteMonth(row: DraftMonthly) {
  if (row.key.startsWith('new-')) return true
  const rows = confirmedMonths()
  const first = rows[0]
  const last = rows[rows.length - 1]
  if (!first || !last || rows.length <= 1) return true
  return row.key === first.key || row.key === last.key
}

function canDeleteDay(row: DraftDaily) {
  if (row.key.startsWith('new-')) return true
  const rows = confirmedDays()
  const first = rows[0]
  const last = rows[rows.length - 1]
  if (!first || !last || rows.length <= 1) return true
  return row.key === first.key || row.key === last.key
}

function suggestedAddMonth() {
  const months = confirmedMonths().map((row) => row.month)
  const first = months[0]
  const last = months[months.length - 1]
  if (!first || !last) return props.sizingMonth
  const after = shiftYearMonth(last, 1)
  if (after <= props.sizingMonth) return after
  return shiftYearMonth(first, -1)
}

function suggestedAddDate() {
  const dates = confirmedDays().map((row) => row.volumeDate)
  const first = dates[0]
  const last = dates[dates.length - 1]
  if (!first || !last) return sizingMonthEnd.value
  const after = addDaysIso(last, 1)
  if (after <= sizingMonthEnd.value) return after
  return addDaysIso(first, -1)
}

function slicePage<T>(rows: T[], currentPage: number, size: number) {
  const start = (currentPage - 1) * size
  return rows.slice(start, start + size)
}

function dayName(date: string | null | undefined) {
  if (!date) return '—'
  try {
    return new Date(`${date}T00:00:00`).toLocaleDateString('en-US', { weekday: 'long' })
  } catch {
    return '—'
  }
}

function formatSlotTime(start: string, end: string) {
  const clock = (value: string) => {
    const match = /T(\d{2}:\d{2})/.exec(value)
    return match?.[1] ?? '—'
  }
  return `${clock(start)}–${clock(end)}`
}

function monthlyRequests(): MonthlyVolumeRequest[] {
  return monthDrafts.value
    .filter((row) => /^\d{4}-\d{2}$/.test(row.month))
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((row) => ({
      month: row.month,
      actualVolume: row.actualVolume,
      commercialRatio: row.commercialRatio ?? 0,
    }))
}

function dailyRequests(): DailyVolumeRequest[] {
  return dayDrafts.value
    .filter((row) => /^\d{4}-\d{2}-\d{2}$/.test(row.volumeDate))
    .sort((a, b) => a.volumeDate.localeCompare(b.volumeDate))
    .map((row) => ({
      volumeDate: row.volumeDate,
      actualVolume: row.actualVolume,
      dailyAdjustmentRatio: row.dailyAdjustmentRatio ?? 0,
    }))
}

async function persistMonthly() {
  const saved = await putMonthlyVolumes.mutateAsync({
    exerciseId: props.exerciseId,
    body: monthlyRequests(),
  })
  emit('update:monthly', saved)
}

async function persistDaily() {
  const saved = await putDailyVolumes.mutateAsync({
    exerciseId: props.exerciseId,
    body: dailyRequests(),
  })
  emit('update:daily', saved)
}

async function persistSlot() {
  const saved = await putSlotVolumes.mutateAsync({
    exerciseId: props.exerciseId,
    body: slotDrafts.value,
  })
  emit('update:slot', saved)
}

function requestApplyPeriod() {
  if (props.readOnly || busy.value) return
  const parsed = slotPeriodSchema.safeParse({
    slotStartDate: draftSlotStartDate.value,
    slotWeeks: draftSlotWeeks.value,
  })
  if (!parsed.success) {
    toast.warning(parsed.error.issues[0]?.message ?? 'Please complete the Slot Period.')
    return
  }
  if (periodSet.value || slotDrafts.value.length) {
    confirmPeriodOpen.value = true
    return
  }
  void applyPeriod()
}

async function applyPeriod() {
  if (props.readOnly || busy.value) return
  try {
    await withBusy('period', async () => {
      const result = await updateSlotPeriod.mutateAsync({
        exerciseId: props.exerciseId,
        body: {
          slotStartDate: draftSlotStartDate.value,
          slotWeeks: Number(draftSlotWeeks.value),
        },
      })
      emit('update:slot', result.volumes)
      confirmPeriodOpen.value = false
      const summary = 'Per-slot Volume grid generated.'
      const shown = showOperationNotices({
        summary,
        notices: result.notices ?? [],
      })
      if (!shown) toast.success(summary)
    })
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Could not apply Slot Period.')
  }
}

function requestClearPeriod() {
  if (props.readOnly || busy.value || !periodSet.value) return
  confirmClearPeriodOpen.value = true
}

async function clearPeriod() {
  if (props.readOnly || busy.value || !periodSet.value) return
  try {
    await withBusy('clear-period', async () => {
      const result = await clearSlotPeriod.mutateAsync(props.exerciseId)
      emit('update:slot', result.volumes)
      draftSlotStartDate.value = ''
      draftSlotWeeks.value = ''
      confirmClearPeriodOpen.value = false
      const summary = 'Slot Period cleared.'
      const shown = showOperationNotices({
        summary,
        notices: result.notices ?? [],
      })
      if (!shown) toast.success(summary)
    })
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Could not clear Slot Period.')
  }
}

function startEditMonth(row: DraftMonthly) {
  if (props.readOnly || busy.value) return
  monthlyForm.resetForm({
    values: {
      month: row.month,
      actualVolume: row.actualVolume,
      commercialRatio: row.commercialRatio ?? 0,
    },
  })
  editKey.value = row.key
}

function startEditDay(row: DraftDaily) {
  if (props.readOnly || busy.value) return
  dailyForm.resetForm({
    values: {
      volumeDate: row.volumeDate,
      actualVolume: row.actualVolume,
      dailyAdjustmentRatio: row.dailyAdjustmentRatio ?? 0,
    },
  })
  editKey.value = row.key
}

function startEditSlot(index: number, current: string | number | null | undefined) {
  if (props.readOnly || busy.value || !periodSet.value) return
  slotForm.resetForm({
    values: { actualVolume: numOrNull(current) },
  })
  slotEditingIndex.value = index
}

function cancelEdit() {
  if (editKey.value?.startsWith('new-')) {
    const key = editKey.value
    monthDrafts.value = monthDrafts.value.filter((row) => row.key !== key)
    dayDrafts.value = dayDrafts.value.filter((row) => row.key !== key)
  }
  editKey.value = null
}

async function withBusy<T>(action: BusyAction, run: () => Promise<T>): Promise<T | undefined> {
  if (busyAction.value) return
  busyAction.value = action
  try {
    return await run()
  } finally {
    busyAction.value = null
  }
}

async function confirmEdit() {
  if (editKey.value == null) return
  const key = editKey.value

  if (tab.value === 'monthly') {
    const result = await monthlyForm.validate()
    if (!result.valid) {
      const message = formErrorText(result.errors)
      if (message) toast.warning(message)
      return
    }
    const nextMonth = String(monthlyForm.values.month).trim()
    const context = monthlyVolumeContextIssue(nextMonth, {
      sizingMonth: props.sizingMonth,
      otherMonths: monthDrafts.value.filter((row) => row.key !== key).map((row) => row.month),
    })
    if (context) {
      monthlyForm.setFieldError(context.path, context.message)
      toast.warning(context.message)
      return
    }
    if (!(await beforeAssociatedDataWrite('MONTHLY', 'Saving Monthly Volume'))) return
    try {
      await withBusy('save', async () => {
        monthDrafts.value = monthDrafts.value.map((row) =>
          row.key === key
            ? {
                key: nextMonth,
                month: nextMonth,
                actualVolume: Number(monthlyForm.values.actualVolume),
                commercialRatio: monthlyForm.values.commercialRatio ?? 0,
              }
            : row,
        )
        editKey.value = null
        await persistMonthly()
        toast.success('Volume updated.')
      })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Update failed.')
    }
    return
  }

  const result = await dailyForm.validate()
  if (!result.valid) {
    const message = formErrorText(result.errors)
    if (message) toast.warning(message)
    return
  }
  const nextDate = String(dailyForm.values.volumeDate).trim()
  const context = dailyVolumeContextIssue(nextDate, {
    sizingMonth: props.sizingMonth,
    sizingMonthEnd: sizingMonthEnd.value,
    otherDates: dayDrafts.value.filter((row) => row.key !== key).map((row) => row.volumeDate),
  })
  if (context) {
    dailyForm.setFieldError(context.path, context.message)
    toast.warning(context.message)
    return
  }
  if (!(await beforeAssociatedDataWrite('DAILY', 'Saving Daily Volume'))) return
  try {
    await withBusy('save', async () => {
      dayDrafts.value = dayDrafts.value.map((row) =>
        row.key === key
          ? {
              key: nextDate,
              volumeDate: nextDate,
              actualVolume: Number(dailyForm.values.actualVolume),
              dailyAdjustmentRatio: dailyForm.values.dailyAdjustmentRatio ?? 0,
            }
          : row,
      )
      editKey.value = null
      await persistDaily()
      toast.success('Volume updated.')
    })
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Update failed.')
  }
}

async function confirmSlotEdit() {
  if (slotEditingIndex.value == null) return
  const idx = slotEditingIndex.value
  const result = await slotForm.validate()
  if (!result.valid) {
    const message = formErrorText(result.errors)
    if (message) toast.warning(message)
    return
  }
  if (!(await beforeAssociatedDataWrite('SLOT', 'Saving Per-slot Volume'))) return
  try {
    await withBusy('save', async () => {
      const row = slotDrafts.value[idx]
      if (row) row.actualVolume = Number(slotForm.values.actualVolume)
      await persistSlot()
      slotEditingIndex.value = null
      toast.success('Volume updated.')
    })
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Update failed.')
  }
}

function addRow() {
  if (props.readOnly || busy.value || editKey.value) return
  const key = `new-${Date.now()}`
  if (tab.value === 'monthly') {
    const nextMonth = suggestedAddMonth()
    monthDrafts.value = [
      { key, month: nextMonth, actualVolume: null, commercialRatio: 0 },
      ...monthDrafts.value,
    ]
    monthlyForm.resetForm({
      values: {
        month: nextMonth,
        actualVolume: toolkitMonthMap.value.get(nextMonth) ?? null,
        commercialRatio: 0,
      },
    })
  } else if (tab.value === 'daily') {
    const nextDate = suggestedAddDate()
    dayDrafts.value = [
      { key, volumeDate: nextDate, actualVolume: null, dailyAdjustmentRatio: 0 },
      ...dayDrafts.value,
    ]
    dailyForm.resetForm({
      values: {
        volumeDate: nextDate,
        actualVolume: toolkitDayMap.value.get(nextDate) ?? null,
        dailyAdjustmentRatio: 0,
      },
    })
  } else {
    return
  }
  editKey.value = key
  page.value = 1
}

async function removeMonth(row: DraftMonthly) {
  if (props.readOnly || busy.value) return
  if (!canDeleteMonth(row)) {
    toast.error('Delete the first or last month so the series stays consecutive.')
    return
  }
  if (row.key.startsWith('new-')) {
    monthDrafts.value = monthDrafts.value.filter((item) => item.key !== row.key)
    if (editKey.value === row.key) editKey.value = null
    return
  }
  const previous = monthDrafts.value
  if (!(await beforeAssociatedDataWrite('MONTHLY', 'Deleting Monthly Volume'))) return
  try {
    await withBusy('delete', async () => {
      monthDrafts.value = previous.filter((item) => item.key !== row.key)
      if (editKey.value === row.key) editKey.value = null
      await persistMonthly()
      toast.success('Row deleted.')
    })
  } catch (error) {
    monthDrafts.value = previous
    toast.error(error instanceof Error ? error.message : 'Delete failed.')
  }
}

async function removeDay(row: DraftDaily) {
  if (props.readOnly || busy.value) return
  if (!canDeleteDay(row)) {
    toast.error('Delete the first or last date so the series stays consecutive.')
    return
  }
  if (row.key.startsWith('new-')) {
    dayDrafts.value = dayDrafts.value.filter((item) => item.key !== row.key)
    if (editKey.value === row.key) editKey.value = null
    return
  }
  const previous = dayDrafts.value
  if (!(await beforeAssociatedDataWrite('DAILY', 'Deleting Daily Volume'))) return
  try {
    await withBusy('delete', async () => {
      dayDrafts.value = previous.filter((item) => item.key !== row.key)
      if (editKey.value === row.key) editKey.value = null
      await persistDaily()
      toast.success('Row deleted.')
    })
  } catch (error) {
    dayDrafts.value = previous
    toast.error(error instanceof Error ? error.message : 'Delete failed.')
  }
}

function openTemplateConfirm() {
  if (tab.value === 'slot' && !periodSet.value) {
    toast.warning('Set a Slot Period to generate the per-slot grid.')
    return
  }
  templateOpen.value = true
}

async function downloadTemplate() {
  if (tab.value === 'slot' && !periodSet.value) {
    toast.warning('Set a Slot Period to generate the per-slot grid.')
    return
  }
  try {
    await withBusy('template', async () => {
      const result =
        tab.value === 'monthly'
          ? await exerciseApi.exportMonthlyVolumeTemplate(props.exerciseId)
          : tab.value === 'daily'
            ? await exerciseApi.exportDailyVolumeTemplate(props.exerciseId)
            : await exerciseApi.exportSlotVolumeTemplate(props.exerciseId)
      triggerDownload(result.blob, result.filename)
      templateOpen.value = false
    })
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Download failed.')
  }
}

async function downloadCurrent() {
  if (tab.value === 'slot' && !periodSet.value) {
    toast.warning('Set a Slot Period to generate the per-slot grid.')
    return
  }
  try {
    await withBusy('export', async () => {
      const result =
        tab.value === 'monthly'
          ? await exerciseApi.exportMonthlyVolumes(props.exerciseId)
          : tab.value === 'daily'
            ? await exerciseApi.exportDailyVolumes(props.exerciseId)
            : await exerciseApi.exportSlotVolumes(props.exerciseId)
      triggerDownload(result.blob, result.filename)
      exportOpen.value = false
    })
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Export failed.')
  }
}

const slotImportConfirmRows = computed(() => {
  const preview = slotImportPreview.value
  if (!preview) return []
  const current =
    preview.currentStartDate && preview.currentWeeks
      ? deriveSlotPeriodLabel(preview.currentStartDate, preview.currentWeeks)
      : 'None'
  return [
    { label: 'New Slot Period', value: deriveSlotPeriodLabel(preview.startDate, preview.weeks) },
    { label: 'Current Slot Period', value: current },
    { label: 'Slots', value: String(preview.totalSlots) },
  ]
})

const seriesImportConfirmRows = computed(() => {
  const preview = seriesImportPreview.value
  if (!preview) return []
  const unit = preview.grain === 'DAILY' ? 'dates' : 'months'
  return [
    { label: 'File rows', value: String(preview.fileRowCount) },
    { label: `Overwrite ${unit}`, value: formatImportKeyList(preview.overwritten) },
    { label: `Add ${unit}`, value: formatImportKeyList(preview.added) },
    { label: `Keep from Toolkit`, value: formatImportKeyList(preview.kept) },
  ]
})

function triggerImport() {
  if (busy.value) return
  fileInput.value?.click()
}

async function onImportFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || props.readOnly) return
  if (tab.value === 'slot') {
    try {
      await withBusy('import', async () => {
        const preview = await previewSlotImport.mutateAsync({
          exerciseId: props.exerciseId,
          file,
        })
        pendingSlotFile.value = file
        slotImportPreview.value = preview
        confirmSlotImportOpen.value = true
      })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Import failed.')
    }
    return
  }
  try {
    await withBusy('import', async () => {
      const preview =
        tab.value === 'monthly'
          ? await previewMonthlyImport.mutateAsync({
              exerciseId: props.exerciseId,
              file,
            })
          : await previewDailyImport.mutateAsync({
              exerciseId: props.exerciseId,
              file,
            })
      pendingSeriesFile.value = file
      pendingSeriesGrain.value = tab.value === 'daily' ? 'daily' : 'monthly'
      seriesImportPreview.value = preview
      confirmSeriesImportOpen.value = true
    })
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Import failed.')
  }
}

async function confirmSeriesImport() {
  const file = pendingSeriesFile.value
  const grain = pendingSeriesGrain.value
  if (!file || !grain || props.readOnly || busy.value) return
  const importScope = grain === 'monthly' ? 'MONTHLY' : 'DAILY'
  const importAction = grain === 'monthly' ? 'Importing Monthly Volume' : 'Importing Daily Volume'
  if (!(await beforeAssociatedDataWrite(importScope, importAction))) return
  try {
    await withBusy('import', async () => {
      if (grain === 'monthly') {
        const saved = await importMonthlyVolumes.mutateAsync({
          exerciseId: props.exerciseId,
          file,
        })
        emit('update:monthly', saved)
      } else {
        const saved = await importDailyVolumes.mutateAsync({
          exerciseId: props.exerciseId,
          file,
        })
        emit('update:daily', saved)
      }
      confirmSeriesImportOpen.value = false
      pendingSeriesFile.value = null
      pendingSeriesGrain.value = null
      seriesImportPreview.value = null
      toast.success('Excel imported.')
    })
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Import failed.')
  }
}

async function confirmSlotImport() {
  const file = pendingSlotFile.value
  if (!file || props.readOnly || busy.value) return
  try {
    await withBusy('import', async () => {
      const result = await importSlotVolumes.mutateAsync({
        exerciseId: props.exerciseId,
        file,
      })
      emit('update:slot', result.volumes)
      draftSlotStartDate.value = result.startDate
      draftSlotWeeks.value = result.weeks
      confirmSlotImportOpen.value = false
      pendingSlotFile.value = null
      slotImportPreview.value = null
      const summary = 'Excel imported.'
      const shown = showOperationNotices({
        summary,
        notices: result.notices ?? [],
      })
      if (!shown) toast.success(summary)
    })
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Import failed.')
  }
}
</script>

<template>
  <div class="space-y-4 rounded-lg border bg-card p-4">
    <TabStrip
      :tabs="[
        { key: 'monthly', label: 'Monthly' },
        { key: 'daily', label: 'Daily' },
        { key: 'slot', label: 'Per-slot' },
      ]"
      :model-value="tab"
      :disabled="busy"
      @update:model-value="tab = $event"
    />

    <Alert variant="info">
      <Info />
      <AlertDescription>{{ volumeHint }}</AlertDescription>
    </Alert>
    <Alert v-if="volumeWarnings.length > 0" variant="warning">
      <TriangleAlert />
      <AlertDescription>
        <p v-if="volumeWarnings.length === 1">{{ volumeWarnings[0] }}</p>
        <ul v-else class="list-disc space-y-1 pl-4">
          <li v-for="warning in volumeWarnings" :key="warning">{{ warning }}</li>
        </ul>
      </AlertDescription>
    </Alert>

    <AdMetric :label="volumeMetric.label" :value="volumeMetric.value" :hint="volumeMetric.hint" />

    <div
      v-if="tab === 'slot' && readOnly"
      class="flex flex-wrap items-baseline gap-x-8 gap-y-1 text-sm"
    >
      <div>
        <span class="text-muted-foreground">Start date</span>
        <span class="ml-3 font-semibold">{{ formatCivilDate(slotStartDate) }}</span>
      </div>
      <div>
        <span class="text-muted-foreground">Weeks</span>
        <span class="ml-3 font-semibold">{{ slotWeeksLabel }}</span>
      </div>
    </div>
    <div
      v-else-if="tab === 'slot'"
      class="flex flex-wrap items-end gap-3 rounded-md border bg-muted/30 px-3 py-3"
    >
      <Field class="w-auto">
        <FieldLabel>Start date</FieldLabel>
        <DatePicker
          v-model="draftSlotStartDate"
          aria-label="Choose slot start date"
          placeholder="Select start date"
          class="w-[180px]"
          :disabled="busy"
        />
      </Field>
      <Field class="w-auto">
        <FieldLabel>Weeks</FieldLabel>
        <NativeSelect
          v-model="draftSlotWeeks"
          class="w-20"
          :disabled="busy"
        >
          <option value="">—</option>
          <option v-for="week in 12" :key="week" :value="week">{{ week }}</option>
        </NativeSelect>
      </Field>
      <Button
        :disabled="busy || !periodReady"
        :loading="busyAction === 'period'"
        @click="requestApplyPeriod"
      >
        {{ busyAction === 'period' ? 'Applying…' : 'Apply Period' }}
      </Button>
      <Button
        variant="destructive"
        :disabled="busy || !periodSet"
        :loading="busyAction === 'clear-period'"
        @click="requestClearPeriod"
      >
        {{ busyAction === 'clear-period' ? 'Clearing…' : 'Clear' }}
      </Button>
    </div>

    <div class="flex flex-wrap items-center justify-between gap-2">
      <h3 class="text-sm font-bold">
        {{
          tab === 'monthly'
            ? 'Monthly Volume'
            : tab === 'daily'
              ? 'Daily Volume'
              : 'Per-slot Volume'
        }}
      </h3>
      <div v-if="!readOnly" class="flex flex-wrap gap-2">
        <Button
          v-if="tab !== 'slot'"
          variant="ghost"
          :disabled="busy || Boolean(editKey)"
          @click="addRow"
        >
          Add row
        </Button>
        <Button
          variant="ghost"
          :disabled="busy || (tab === 'slot' && !periodSet)"
          :loading="busyAction === 'template'"
          @click="openTemplateConfirm"
        >
          {{ busyAction === 'template' ? 'Downloading…' : 'Download Excel Template' }}
        </Button>
        <Button
          variant="ghost"
          :disabled="busy || (tab === 'slot' && !periodSet)"
          :loading="busyAction === 'export'"
          @click="exportOpen = true"
        >
          {{ busyAction === 'export' ? 'Exporting…' : 'Export Current' }}
        </Button>
        <Button
          :disabled="busy"
          :loading="busyAction === 'import'"
          @click="triggerImport"
        >
          {{ busyAction === 'import' ? 'Importing…' : 'Import Excel' }}
        </Button>
        <input
          ref="fileInput"
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          class="hidden"
          @change="onImportFile"
        />
      </div>
    </div>

    <div class="min-w-0 overflow-x-auto rounded-md border">
      <Table v-if="tab === 'monthly'">
        <TableHeader>
          <TableRow>
            <TableHead>Month</TableHead>
            <TableHead class="text-right">{{ withUnit('Actual Volume', FieldUnit.transactions) }}</TableHead>
            <TableHead class="text-right">{{ withUnit('Commercial Ratio', FieldUnit.percent) }}</TableHead>
            <TableHead v-if="!readOnly">Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow
            v-for="row in pagedMonths"
            :key="row.key"
            :class="editKey === row.key ? 'bg-muted/30' : undefined"
          >
            <template v-if="editKey === row.key">
              <TableCell :colspan="readOnly ? 3 : 4" class="whitespace-normal">
                <FieldGroup class="grid items-start gap-3 sm:grid-cols-3">
                  <Field :data-invalid="Boolean(monthlyErrors.month) || undefined">
                    <FieldLabel>Month</FieldLabel>
                    <MonthPicker
                      v-model="month"
                      size="sm"
                      class="w-full text-sm"
                      :invalid="Boolean(monthlyErrors.month)"
                    />
                    <FieldError :errors="fieldErrors(monthlyErrors.month)" />
                  </Field>
                  <Field :data-invalid="Boolean(monthlyErrors.actualVolume) || undefined">
                    <FieldLabel>{{ withUnit('Actual Volume', FieldUnit.transactions) }}</FieldLabel>
                    <NumberFieldControl
                      v-model="monthlyActualVolume"
                      size="sm"
                      class="w-full text-right"
                      :invalid="Boolean(monthlyErrors.actualVolume)"
                    />
                    <FieldError :errors="fieldErrors(monthlyErrors.actualVolume)" />
                  </Field>
                  <Field :data-invalid="Boolean(monthlyErrors.commercialRatio) || undefined">
                    <FieldLabel>{{ withUnit('Commercial Ratio', FieldUnit.percent) }}</FieldLabel>
                    <NumberFieldControl
                      v-model="commercialPercent"
                      size="sm"
                      class="w-full text-right"
                      placeholder="0"
                      :min="RATIO_PERCENT_MIN"
                      :invalid="Boolean(monthlyErrors.commercialRatio)"
                    />
                    <FieldError :errors="fieldErrors(monthlyErrors.commercialRatio)" />
                  </Field>
                </FieldGroup>
                <div class="mt-3 flex justify-end gap-3">
                  <TableTextLink :disabled="busy" @click="confirmEdit">
                    {{ busyAction === 'save' ? 'Saving…' : 'Confirm' }}
                  </TableTextLink>
                  <TableTextLink :disabled="busyAction === 'save'" @click="cancelEdit">
                    Cancel
                  </TableTextLink>
                </div>
              </TableCell>
            </template>
            <template v-else>
              <TableCell>{{ row.month }}</TableCell>
              <TableCell class="text-right">{{ formatNumber(row.actualVolume, 2) }}</TableCell>
              <TableCell class="text-right">{{ formatPercent(row.commercialRatio ?? 0) }}</TableCell>
              <TableCell v-if="!readOnly">
                <span class="inline-flex gap-3">
                  <TableTextLink :disabled="busy" @click="startEditMonth(row)">Edit</TableTextLink>
                  <TableTextLink
                    destructive
                    :disabled="busy || !canDeleteMonth(row)"
                    @click="removeMonth(row)"
                  >
                    {{ busyAction === 'delete' ? 'Deleting…' : 'Delete' }}
                  </TableTextLink>
                </span>
              </TableCell>
            </template>
          </TableRow>
          <TableRow v-if="!monthDrafts.length">
            <TableCell :colspan="readOnly ? 3 : 4" class="h-20 text-center text-muted-foreground">
              No monthly volumes yet.
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>

      <Table v-else-if="tab === 'daily'">
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Day</TableHead>
            <TableHead class="text-right">{{ withUnit('Actual Volume', FieldUnit.transactions) }}</TableHead>
            <TableHead class="text-right">{{ withUnit('Daily Adj. Ratio', FieldUnit.percent) }}</TableHead>
            <TableHead v-if="!readOnly">Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow
            v-for="row in pagedDays"
            :key="row.key"
            :class="editKey === row.key ? 'bg-muted/30' : undefined"
          >
            <template v-if="editKey === row.key">
              <TableCell :colspan="readOnly ? 4 : 5" class="whitespace-normal">
                <FieldGroup class="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Field :data-invalid="Boolean(dailyErrors.volumeDate) || undefined">
                    <FieldLabel>Date</FieldLabel>
                    <DatePicker
                      v-model="volumeDate"
                      size="sm"
                      aria-label="Volume date"
                      placeholder="Select date"
                      class="w-full text-sm"
                      :invalid="Boolean(dailyErrors.volumeDate)"
                    />
                    <FieldError :errors="fieldErrors(dailyErrors.volumeDate)" />
                  </Field>
                  <Field>
                    <FieldLabel>Day</FieldLabel>
                    <ReadOnlyField class="h-8 min-h-8" :value="dayName(volumeDate)" />
                  </Field>
                  <Field :data-invalid="Boolean(dailyErrors.actualVolume) || undefined">
                    <FieldLabel>{{ withUnit('Actual Volume', FieldUnit.transactions) }}</FieldLabel>
                    <NumberFieldControl
                      v-model="dailyActualVolume"
                      size="sm"
                      class="w-full text-right"
                      :invalid="Boolean(dailyErrors.actualVolume)"
                    />
                    <FieldError :errors="fieldErrors(dailyErrors.actualVolume)" />
                  </Field>
                  <Field :data-invalid="Boolean(dailyErrors.dailyAdjustmentRatio) || undefined">
                    <FieldLabel>{{ withUnit('Daily Adj. Ratio', FieldUnit.percent) }}</FieldLabel>
                    <NumberFieldControl
                      v-model="dailyAdjPercent"
                      size="sm"
                      class="w-full text-right"
                      placeholder="0"
                      :min="RATIO_PERCENT_MIN"
                      :invalid="Boolean(dailyErrors.dailyAdjustmentRatio)"
                    />
                    <FieldError :errors="fieldErrors(dailyErrors.dailyAdjustmentRatio)" />
                  </Field>
                </FieldGroup>
                <div class="mt-3 flex justify-end gap-3">
                  <TableTextLink :disabled="busy" @click="confirmEdit">
                    {{ busyAction === 'save' ? 'Saving…' : 'Confirm' }}
                  </TableTextLink>
                  <TableTextLink :disabled="busyAction === 'save'" @click="cancelEdit">
                    Cancel
                  </TableTextLink>
                </div>
              </TableCell>
            </template>
            <template v-else>
              <TableCell>{{ row.volumeDate }}</TableCell>
              <TableCell>{{ dayName(row.volumeDate) }}</TableCell>
              <TableCell class="text-right">{{ formatNumber(row.actualVolume, 2) }}</TableCell>
              <TableCell class="text-right">{{ formatPercent(row.dailyAdjustmentRatio ?? 0) }}</TableCell>
              <TableCell v-if="!readOnly">
                <span class="inline-flex gap-3">
                  <TableTextLink :disabled="busy" @click="startEditDay(row)">Edit</TableTextLink>
                  <TableTextLink
                    destructive
                    :disabled="busy || !canDeleteDay(row)"
                    @click="removeDay(row)"
                  >
                    {{ busyAction === 'delete' ? 'Deleting…' : 'Delete' }}
                  </TableTextLink>
                </span>
              </TableCell>
            </template>
          </TableRow>
          <TableRow v-if="!dayDrafts.length">
            <TableCell :colspan="readOnly ? 4 : 5" class="h-20 text-center text-muted-foreground">
              No daily volumes yet.
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>

      <Table v-else>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Slot</TableHead>
            <TableHead class="text-right">{{ withUnit('Actual Volume', FieldUnit.transactions) }}</TableHead>
            <TableHead v-if="!readOnly">Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow
            v-for="{ row, index } in pagedSlot"
            :key="`${row.slotStartAt}-${index}`"
            :class="slotEditingIndex === index ? 'bg-muted/30' : undefined"
          >
            <template v-if="slotEditingIndex === index">
              <TableCell :colspan="readOnly ? 3 : 4" class="whitespace-normal">
                <FieldGroup class="grid items-start gap-3 sm:grid-cols-3">
                  <Field>
                    <FieldLabel>Date</FieldLabel>
                    <ReadOnlyField class="h-8 min-h-8" :value="row.slotStartAt.slice(0, 10)" />
                  </Field>
                  <Field>
                    <FieldLabel>Slot</FieldLabel>
                    <ReadOnlyField
                      class="h-8 min-h-8"
                      :value="formatSlotTime(row.slotStartAt, row.slotEndAt)"
                    />
                  </Field>
                  <Field :data-invalid="Boolean(slotErrors.actualVolume) || undefined">
                    <FieldLabel>{{ withUnit('Actual Volume', FieldUnit.transactions) }}</FieldLabel>
                    <NumberFieldControl
                      v-model="slotActualVolume"
                      size="sm"
                      class="w-full text-right"
                      :invalid="Boolean(slotErrors.actualVolume)"
                    />
                    <FieldError :errors="fieldErrors(slotErrors.actualVolume)" />
                  </Field>
                </FieldGroup>
                <div class="mt-3 flex justify-end gap-3">
                  <TableTextLink :disabled="busy" @click="confirmSlotEdit">
                    {{ busyAction === 'save' ? 'Saving…' : 'Confirm' }}
                  </TableTextLink>
                  <TableTextLink :disabled="busyAction === 'save'" @click="slotEditingIndex = null">
                    Cancel
                  </TableTextLink>
                </div>
              </TableCell>
            </template>
            <template v-else>
              <TableCell>{{ row.slotStartAt.slice(0, 10) }}</TableCell>
              <TableCell>{{ formatSlotTime(row.slotStartAt, row.slotEndAt) }}</TableCell>
              <TableCell class="text-right">{{ formatNumber(row.actualVolume, 2) }}</TableCell>
              <TableCell v-if="!readOnly">
                <TableTextLink :disabled="busy" @click="startEditSlot(index, row.actualVolume)">
                  Edit
                </TableTextLink>
              </TableCell>
            </template>
          </TableRow>
          <TableRow v-if="!slotDrafts.length">
            <TableCell :colspan="readOnly ? 3 : 4" class="h-20 text-center text-muted-foreground">
              {{
                periodSet
                  ? 'No slot training volumes yet.'
                  : 'Set a Slot Period or import Excel to generate the per-slot grid.'
              }}
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>

    <TablePager
      :total="currentTotal"
      :page="page"
      :page-size="pageSize"
      :label="tab === 'monthly' ? 'months' : tab === 'daily' ? 'days' : 'slots'"
      @update:page="page = $event"
      @update:page-size="
        (size) => {
          pageSize = size
          page = 1
        }
      "
    />

    <ConfirmDialog
      v-model:open="templateOpen"
      title="Download Excel Template"
      description="Download a blank volume Excel template for this grain?"
      confirm-label="Download"
      confirm-variant="default"
      :pending="busyAction === 'template'"
      @confirm="downloadTemplate"
    />

    <ConfirmDialog
      v-model:open="exportOpen"
      title="Export Volume"
      description="Download the current volume sheet as an Excel file?"
      confirm-label="Export"
      confirm-variant="default"
      :pending="busyAction === 'export'"
      @confirm="downloadCurrent"
    />

    <ConfirmDialog
      v-model:open="confirmPeriodOpen"
      title="Change Slot Period"
      description="Changing the period rebuilds the Per-slot grid and clears saved Slot Simulation."
      confirm-label="Apply Period"
      confirm-variant="default"
      :pending="busyAction === 'period'"
      @confirm="applyPeriod"
    />

    <ConfirmDialog
      v-model:open="confirmClearPeriodOpen"
      title="Clear Slot Period"
      description="Clearing the period removes the Per-slot grid and saved Slot Simulation."
      confirm-label="Clear"
      :pending="busyAction === 'clear-period'"
      @confirm="clearPeriod"
    />

    <ConfirmDialog
      v-model:open="confirmSeriesImportOpen"
      :title="
        pendingSeriesGrain === 'daily' ? 'Import Daily Volume' : 'Import Monthly Volume'
      "
      description="This resets the grid from Toolkit volume, then merges the file. All edits on this Exercise Volume grid are discarded, including rows already saved."
      confirm-label="Import"
      confirm-variant="default"
      wide
      :rows="seriesImportConfirmRows"
      :pending="busyAction === 'import'"
      @confirm="confirmSeriesImport"
    />

    <ConfirmDialog
      v-model:open="confirmSlotImportOpen"
      title="Import Per-slot Volume"
      description="This replaces the current Per-slot grid, applies the inferred Slot Period, and clears saved Slot Simulation."
      confirm-label="Import"
      confirm-variant="default"
      wide
      :rows="slotImportConfirmRows"
      :pending="busyAction === 'import'"
      @confirm="confirmSlotImport"
    />
  </div>
</template>
