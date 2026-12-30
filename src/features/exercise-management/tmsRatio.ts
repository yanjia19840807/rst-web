import type { CycleTimeBaseline, DailyVolume, ExerciseTmsSession, MonthlyVolume, TmsRatio } from './types'

export const TMS_RATIO_THRESHOLD = 0.8
export const TMS_RATIO_MONTHLY_WINDOW = 3

export const TMS_RATIO_SOURCES = {
  daily: 'daily',
  monthlyAverage: 'monthly-average',
} as const

export const TMS_RATIO_REASONS = {
  ok: 'ok',
  incompleteCoverage: 'incomplete-coverage',
  belowThreshold: 'below-threshold',
  dailyVolumeZero: 'daily-volume-zero',
  monthlyVolumeMissing: 'monthly-volume-missing',
  monthlyVolumeZero: 'monthly-volume-zero',
} as const

const METHOD_HINT =
  'TMS ÷ period volume. Daily if complete; else latest ≤3 months average × TMS days.'

export function computeTmsRatio(input: {
  tmsFrom: string | null | undefined
  tmsTo: string | null | undefined
  daily: DailyVolume[]
  monthly?: MonthlyVolume[]
  sessions: ExerciseTmsSession[]
}): TmsRatio | null {
  const from = input.tmsFrom
  const to = input.tmsTo
  if (!from || !to || to < from) return null

  const datesWithData = new Set<string>()
  let dailyVolumeSum = 0
  for (const row of input.daily) {
    if (row.actualVolume == null || !row.volumeDate) continue
    if (row.volumeDate < from || row.volumeDate > to) continue
    datesWithData.add(row.volumeDate)
    dailyVolumeSum += Number(row.actualVolume)
  }

  let missingDateCount = 0
  let tmsDays = 0
  for (let date = from; date <= to; date = nextIsoDate(date)) {
    tmsDays++
    if (datesWithData.has(date)) continue
    missingDateCount++
  }

  const tmsVolumeSum = input.sessions
    .filter((session) => session.included)
    .reduce((sum, session) => sum + (session.processedVolume == null ? 0 : Number(session.processedVolume)), 0)

  if (missingDateCount === 0) {
    if (dailyVolumeSum === 0) {
      return {
        reason: TMS_RATIO_REASONS.dailyVolumeZero,
        ratio: null,
        tmsVolumeSum,
        dailyVolumeSum,
        missingDateCount: 0,
        threshold: TMS_RATIO_THRESHOLD,
        denominatorSource: TMS_RATIO_SOURCES.daily,
        monthlyMonthCount: 0,
      }
    }
    return ratioResult(tmsVolumeSum, dailyVolumeSum, TMS_RATIO_SOURCES.daily, 0, 0)
  }

  const window = latestMonthlyWindow(input.monthly ?? [])
  if (window.length === 0) {
    return {
      reason: TMS_RATIO_REASONS.monthlyVolumeMissing,
      ratio: null,
      tmsVolumeSum,
      dailyVolumeSum: 0,
      missingDateCount,
      threshold: TMS_RATIO_THRESHOLD,
      denominatorSource: TMS_RATIO_SOURCES.monthlyAverage,
      monthlyMonthCount: 0,
    }
  }
  let monthSum = 0
  let calendarDays = 0
  for (const row of window) {
    monthSum += Number(row.actualVolume)
    calendarDays += daysInMonth(row.month)
  }
  if (monthSum === 0 || calendarDays === 0) {
    return {
      reason: TMS_RATIO_REASONS.monthlyVolumeZero,
      ratio: null,
      tmsVolumeSum,
      dailyVolumeSum: 0,
      missingDateCount,
      threshold: TMS_RATIO_THRESHOLD,
      denominatorSource: TMS_RATIO_SOURCES.monthlyAverage,
      monthlyMonthCount: window.length,
    }
  }
  const periodVolume = (monthSum * tmsDays) / calendarDays
  return ratioResult(
    tmsVolumeSum,
    periodVolume,
    TMS_RATIO_SOURCES.monthlyAverage,
    window.length,
    missingDateCount,
  )
}

function ratioResult(
  tmsVolumeSum: number,
  periodVolume: number,
  denominatorSource: string,
  monthlyMonthCount: number,
  missingDateCount: number,
): TmsRatio {
  const ratio = tmsVolumeSum / periodVolume
  return {
    reason: ratio < TMS_RATIO_THRESHOLD ? TMS_RATIO_REASONS.belowThreshold : TMS_RATIO_REASONS.ok,
    ratio,
    tmsVolumeSum,
    dailyVolumeSum: periodVolume,
    missingDateCount,
    threshold: TMS_RATIO_THRESHOLD,
    denominatorSource,
    monthlyMonthCount,
  }
}

function latestMonthlyWindow(monthly: MonthlyVolume[]): MonthlyVolume[] {
  return monthly
    .filter((row) => row.month && row.actualVolume != null)
    .sort((a, b) => b.month.localeCompare(a.month))
    .slice(0, TMS_RATIO_MONTHLY_WINDOW)
}

function daysInMonth(yearMonth: string): number {
  const [year, month] = yearMonth.split('-').map(Number)
  if (!year || !month) return 0
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

export function attachSystemTmsRatio(
  baseline: CycleTimeBaseline | null | undefined,
  input: Parameters<typeof computeTmsRatio>[0],
): CycleTimeBaseline | null {
  if (!baseline) return null
  if (baseline.baselineType?.toUpperCase() !== 'SYSTEM') {
    return { ...baseline, tmsRatio: null }
  }
  return { ...baseline, tmsRatio: computeTmsRatio(input) }
}

export function formatTmsRatioPercent(ratio: number | string | null | undefined): string {
  if (ratio == null || ratio === '') return '—'
  const percent = Math.round(Number(ratio) * 10000) / 100
  if (!Number.isFinite(percent)) return '—'
  return `${percent.toFixed(2)}%`
}

export function tmsRatioLabel(ratio: TmsRatio | null | undefined): string {
  return formatTmsRatioPercent(ratio?.ratio)
}

export function tmsRatioDescription(ratio: TmsRatio | null | undefined): string {
  if (!ratio) return METHOD_HINT
  if (ratio.reason === TMS_RATIO_REASONS.incompleteCoverage) {
    const days = ratio.missingDateCount
    return `Daily missing for ${days} day${days === 1 ? '' : 's'} in the TMS period.`
  }
  if (ratio.reason === TMS_RATIO_REASONS.dailyVolumeZero) {
    return 'Daily volume is 0, so the ratio cannot be computed.'
  }
  if (ratio.reason === TMS_RATIO_REASONS.monthlyVolumeMissing) {
    return `${METHOD_HINT} Daily incomplete; monthly missing.`
  }
  if (ratio.reason === TMS_RATIO_REASONS.monthlyVolumeZero) {
    return `${METHOD_HINT} Daily incomplete; monthly total is 0.`
  }
  const below = ratio.reason === TMS_RATIO_REASONS.belowThreshold ? ' Below 80%.' : ''
  if (ratio.denominatorSource === TMS_RATIO_SOURCES.monthlyAverage) {
    const months = ratio.monthlyMonthCount ?? 0
    return `${METHOD_HINT} Using ${months}-month average.${below}`
  }
  return `${METHOD_HINT} Using Daily.${below}`
}

function nextIsoDate(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00.000Z`)
  date.setUTCDate(date.getUTCDate() + 1)
  return date.toISOString().slice(0, 10)
}
