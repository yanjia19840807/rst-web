import { formatCivilDate, formatMonth } from '@/lib/datetime'

export interface SizingWindows {
  monthTrain: string
  monthForecast: string
  dailyTrain: string
  dailyForecast: string
}

export interface DerivedHintLine {
  label: string
  note: string
  value: string
}

export interface SlotKey {
  slotStartAt: string
  slotEndAt: string
}

const SLOT_MINUTES = 30
/** Inclusive start of the first slot each civil day (00:00). */
const SLOT_DAY_START_MINUTES = 0
/** Exclusive end of the last slot each civil day (24:00 → last slot 23:30–00:00). */
const SLOT_DAY_END_MINUTES = 24 * 60

function parseYearMonth(ym: string): { year: number; month: number } | null {
  const match = /^(\d{4})-(\d{2})$/.exec(ym.trim())
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  if (month < 1 || month > 12) return null
  return { year, month }
}

/** Shift a `yyyy-MM` by `delta` months. */
export function shiftYearMonth(ym: string, delta: number): string {
  const parsed = parseYearMonth(ym)
  if (!parsed) return ym
  const index = parsed.year * 12 + (parsed.month - 1) + delta
  const year = Math.floor(index / 12)
  const month = (index % 12) + 1
  return formatMonth(`${year}-${String(month).padStart(2, '0')}`)
}

function monthDayRange(ym: string): string {
  const parsed = parseYearMonth(ym)
  if (!parsed) return '—'
  const last = new Date(parsed.year, parsed.month, 0).getDate()
  const start = `${ym}-01`
  const end = `${ym}-${String(last).padStart(2, '0')}`
  return `${formatCivilDate(start)} – ${formatCivilDate(end)}`
}

function monthSpanRange(fromYm: string, toYm: string): string {
  const from = parseYearMonth(fromYm)
  const to = parseYearMonth(toYm)
  if (!from || !to) return '—'
  const last = new Date(to.year, to.month, 0).getDate()
  return `${formatCivilDate(`${fromYm}-01`)} – ${formatCivilDate(`${toYm}-${String(last).padStart(2, '0')}`)}`
}

/** Max months sent to FastAPI forecast (and Toolkit seed), ending at Sizing Month. */
export const MAX_VOLUME_HISTORY_MONTHS = 36

export function volumeHistoryFloorMonth(sizingMonth: string): string {
  return shiftYearMonth(sizingMonth, -(MAX_VOLUME_HISTORY_MONTHS - 1))
}

export function volumeHistoryFloorDate(sizingMonth: string): string {
  return `${volumeHistoryFloorMonth(sizingMonth)}-01`
}

export function addDaysIso(iso: string, days: number): string {
  const dt = new Date(`${iso}T00:00:00`)
  if (Number.isNaN(dt.getTime())) return iso
  dt.setDate(dt.getDate() + days)
  const year = dt.getFullYear()
  const month = String(dt.getMonth() + 1).padStart(2, '0')
  const day = String(dt.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** Chart history + forecast windows derived from Sizing Month. */
export function deriveSizingWindows(sizingMonth: string): SizingWindows {
  if (!parseYearMonth(sizingMonth)) {
    return {
      monthTrain: '—',
      monthForecast: '—',
      dailyTrain: '—',
      dailyForecast: '—',
    }
  }
  return {
    monthTrain: `${formatMonth(shiftYearMonth(sizingMonth, -2))} – ${formatMonth(sizingMonth)}`,
    monthForecast: `${formatMonth(shiftYearMonth(sizingMonth, 1))} – ${formatMonth(shiftYearMonth(sizingMonth, 3))}`,
    dailyTrain: monthSpanRange(`${sizingMonth.slice(0, 4)}-01`, sizingMonth),
    dailyForecast: monthDayRange(shiftYearMonth(sizingMonth, 1)),
  }
}

/** Resolved slot window: start – end (N week(s)). */
export function deriveSlotPeriodLabel(
  startDate: string | null | undefined,
  weeks: number | null | undefined,
): string {
  const n = Number(weeks)
  if (!startDate || !Number.isFinite(n) || n < 1) return '—'
  const end = addDaysIso(startDate, n * 7 - 1)
  const weekLabel = n === 1 ? '1 week' : `${n} weeks`
  return `${formatCivilDate(startDate)} – ${formatCivilDate(end)} (${weekLabel})`
}

/** Last civil day of a `yyyy-MM` sizing month, or empty when the month is invalid. */
export function sizingMonthEndDate(sizingMonth: string): string {
  const parsed = parseYearMonth(sizingMonth)
  if (!parsed) return ''
  const last = new Date(parsed.year, parsed.month, 0).getDate()
  return `${sizingMonth}-${String(last).padStart(2, '0')}`
}

/**
 * Volume Input → Monthly. Names the sizing month Sizing Simulation actually checks.
 */
export function volumeMonthlyHint(sizingMonth: string): string {
  const month = formatMonth(sizingMonth)
  const floor = formatMonth(volumeHistoryFloorMonth(sizingMonth))
  const forecast = `${formatMonth(shiftYearMonth(sizingMonth, 1))} – ${formatMonth(shiftYearMonth(sizingMonth, 3))}`
  return `Sizing Simulation requires Actual Volume for ${month}. Months before ${month} are optional and do not replace it. Actual Volume is required on every entered or imported month. Keep months consecutive, unique, and on or before ${month}. Import must overlap or adjoin existing Toolkit months. Missing months are listed in the error. Filled months from ${floor} through ${month} are used for the forecast. History shorter than 24 months uses a baseline forecast. ${forecast} is calculated and cannot be entered. Commercial Ratio is optional; blank means 0%.`
}

/**
 * Volume Input → Daily. Names the last day of the sizing month.
 */
export function volumeDailyHint(sizingMonth: string): string {
  const end = formatCivilDate(sizingMonthEndDate(sizingMonth))
  const nextMonth = shiftYearMonth(sizingMonth, 1)
  const forecast = monthDayRange(nextMonth)
  return `Daily Volume is optional. Leave it empty to run Monthly sizing only; Submit records that Daily sizing was skipped. If you enter any day, Actual Volume on ${end} (the last day of ${formatMonth(sizingMonth)}) is required. Earlier dates are optional and do not replace that day. Actual Volume is required on every entered or imported date. Keep dates consecutive, unique, and on or before ${end}. Import must overlap or adjoin existing Toolkit dates. Missing dates are listed in the error. History shorter than 28 days uses a baseline forecast. ${forecast} is forecast and cannot be entered. Daily Volume Adjustment Ratio is optional; blank means 0%.`
}

/**
 * Volume Input → Per-slot. Sizing Simulation does not read this grid.
 */
export function volumeSlotHint(
  startDate: string | null | undefined,
  weeks: number | null | undefined,
): string {
  const window = deriveSlotPeriodLabel(startDate, weeks)
  const period =
    window === '—'
      ? 'Set a Slot Period of 1–12 weeks first.'
      : `Current Slot Period is ${window}.`
  return `${period} Slot Simulation requires Actual Volume on every slot. Enter 0 when a slot has no volume. Import requires Actual Volume on every row and must cover a whole number of weeks, with every 30-minute slot present. Sizing Simulation does not use this grid. Each day is 00:00–24:00 in 30-minute slots. Applying a period rebuilds the grid.`
}

export const TMS_PERIOD_HINT_DESCRIPTION =
  'Links COMPLETED TMS sessions in this inclusive date range and refreshes the SYSTEM median. Changing the range adds or drops sessions.'

export function sizingHintLines(sizingMonth: string): DerivedHintLine[] {
  const w = deriveSizingWindows(sizingMonth)
  return [
    { label: 'Month forecast', note: 'next 3 months', value: w.monthForecast },
    { label: 'Daily forecast', note: 'all days in next month', value: w.dailyForecast },
  ]
}

export function slotHintLines(startDate: string, weeks: number): DerivedHintLine[] {
  return [
    {
      label: 'Resolved window',
      note: 'start date + selected weeks',
      value: deriveSlotPeriodLabel(startDate, weeks),
    },
    {
      label: 'Slot grid',
      note: 'each day in the window',
      value: '00:00–24:00 / 30 min',
    },
  ]
}

export function formatTmsPeriodLabel(
  tmsFrom?: string | null,
  tmsTo?: string | null,
): string {
  const from = tmsFrom?.trim() ?? ''
  const to = tmsTo?.trim() ?? ''
  if (!from || !to) return '—'
  return `${formatCivilDate(from)} – ${formatCivilDate(to)}`
}

export function tmsHintLines(tmsFrom?: string | null, tmsTo?: string | null): DerivedHintLine[] {
  const from = tmsFrom?.trim() ?? ''
  const to = tmsTo?.trim() ?? ''
  const valid = Boolean(from && to && to >= from)
  return [
    {
      label: 'Resolved window',
      note: 'inclusive from / to',
      value: valid ? `${formatCivilDate(from)} – ${formatCivilDate(to)}` : '—',
    },
    {
      label: 'Linked sessions',
      note: 'this Toolkit, COMPLETED only',
      value: 'Embedded TMS population for Cycle Time',
    },
    {
      label: 'SYSTEM Cycle Time',
      note: 'median of included sessions',
      value: 'Refreshed when the period is saved',
    },
  ]
}

/** Chart history months: sizingMonth-2 … sizingMonth. Not a Volume Input row type. */
export function monthlyTrainMonths(sizingMonth: string): string[] {
  if (!parseYearMonth(sizingMonth)) return []
  return [-2, -1, 0].map((delta) => shiftYearMonth(sizingMonth, delta))
}

/** Chart history days: all days in sizing month. Not a Volume Input row type. */
export function dailyTrainDates(sizingMonth: string): string[] {
  const parsed = parseYearMonth(sizingMonth)
  if (!parsed) return []
  const last = new Date(parsed.year, parsed.month, 0).getDate()
  const out: string[] = []
  for (let day = 1; day <= last; day++) {
    out.push(`${sizingMonth}-${String(day).padStart(2, '0')}`)
  }
  return out
}

/** Daily chart / SLA history: 1 Jan of the sizing year through sizing month. */
export function dailyChartHistoryDates(sizingMonth: string): string[] {
  const parsed = parseYearMonth(sizingMonth)
  if (!parsed) return []
  const out: string[] = []
  for (let month = 1; month <= parsed.month; month++) {
    out.push(...dailyTrainDates(`${parsed.year}-${String(month).padStart(2, '0')}`))
  }
  return out
}

/** Slot training date range end (inclusive). */
export function slotTrainEndDate(
  startDate: string | null | undefined,
  weeks: number | null | undefined,
): string {
  const n = Number(weeks)
  if (!startDate || !Number.isFinite(n) || n < 1) return startDate ?? ''
  return addDaysIso(startDate, n * 7 - 1)
}

/** Volume Input per-slot train keys: 00:00–24:00 in 30-minute steps. */
export function slotTrainKeys(
  startDate: string | null | undefined,
  weeks: number | null | undefined,
): SlotKey[] {
  if (!startDate || weeks == null) return []
  const endDate = slotTrainEndDate(startDate, weeks)
  if (!endDate || endDate < startDate) return []
  const out: SlotKey[] = []
  let cur = startDate
  while (cur <= endDate) {
    for (let minutes = SLOT_DAY_START_MINUTES; minutes < SLOT_DAY_END_MINUTES; minutes += SLOT_MINUTES) {
      const startH = Math.floor(minutes / 60)
      const startM = minutes % 60
      const endTotal = minutes + SLOT_MINUTES
      const endH = Math.floor(endTotal / 60)
      const endM = endTotal % 60
      const slotStartAt = `${cur}T${String(startH).padStart(2, '0')}:${String(startM).padStart(2, '0')}:00`
      const endDay = endH === 24 ? addDaysIso(cur, 1) : cur
      const endHour = endH === 24 ? 0 : endH
      const slotEndAt = `${endDay}T${String(endHour).padStart(2, '0')}:${String(endM).padStart(2, '0')}:00`
      out.push({ slotStartAt, slotEndAt })
    }
    cur = addDaysIso(cur, 1)
  }
  return out
}
