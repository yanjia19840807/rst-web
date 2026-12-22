export const MONTHLY_BASELINE_MIN = 12
export const MONTHLY_SEASONAL_MIN = 24
export const DAILY_WEEKDAY_MIN = 7
export const DAILY_SEASONAL_MIN = 28

export type MonthlyVolumeHintRow = {
  month: string
  actualVolume: number | null
}

export type DailyVolumeHintRow = {
  volumeDate: string
  actualVolume: number | null
}

function filledMonthly(rows: MonthlyVolumeHintRow[]) {
  return rows.filter((row) => row.actualVolume != null && Number.isFinite(row.actualVolume))
}

function filledDaily(rows: DailyVolumeHintRow[]) {
  return rows.filter((row) => row.actualVolume != null && Number.isFinite(row.actualVolume))
}

export function monthlyHistoryWarning(rows: MonthlyVolumeHintRow[]): string | null {
  const history = filledMonthly(rows)
  const count = history.length
  if (count === 0 || count >= MONTHLY_SEASONAL_MIN) return null
  if (count < MONTHLY_BASELINE_MIN) {
    return (
      `Monthly history has ${count} month${count === 1 ? '' : 's'}. ` +
      `Sizing Simulation will use a baseline forecast. ` +
      `Add at least ${MONTHLY_BASELINE_MIN - count} more months to reach ${MONTHLY_BASELINE_MIN}, ` +
      `or ${MONTHLY_SEASONAL_MIN - count} more months to reach ${MONTHLY_SEASONAL_MIN}, ` +
      `in Associated Data → Volume Input → Monthly.`
    )
  }
  return (
    `Monthly history has ${count} months. ` +
    `Sizing Simulation will use a baseline forecast. ` +
    `Add at least ${MONTHLY_SEASONAL_MIN - count} more months to reach ${MONTHLY_SEASONAL_MIN} ` +
    `in Associated Data → Volume Input → Monthly.`
  )
}

export function dailyHistoryWarning(rows: DailyVolumeHintRow[]): string | null {
  const history = filledDaily(rows)
  const count = history.length
  if (count === 0 || count >= DAILY_SEASONAL_MIN) return null
  if (count < DAILY_WEEKDAY_MIN) {
    return (
      `Daily history has ${count} day${count === 1 ? '' : 's'}. ` +
      `Sizing Simulation will use a baseline forecast. ` +
      `Add at least ${DAILY_WEEKDAY_MIN - count} more days to reach ${DAILY_WEEKDAY_MIN}, ` +
      `or ${DAILY_SEASONAL_MIN - count} more days to reach ${DAILY_SEASONAL_MIN}, ` +
      `in Associated Data → Volume Input → Daily.`
    )
  }
  return (
    `Daily history has ${count} days. ` +
    `Sizing Simulation will repeat the latest same weekday. ` +
    `Add at least ${DAILY_SEASONAL_MIN - count} more days to reach ${DAILY_SEASONAL_MIN} ` +
    `in Associated Data → Volume Input → Daily.`
  )
}

export function monthlyOutlierWarning(rows: MonthlyVolumeHintRow[]): string | null {
  const history = filledMonthly(rows)
  if (history.length < 3) return null
  const values = history.map((row) => Number(row.actualVolume))
  const sorted = [...values].sort((a, b) => a - b)
  const median = sorted[Math.floor(sorted.length / 2)] ?? 0
  if (median <= 0) return null
  const spike = history.find((row) => Number(row.actualVolume) > Math.max(median * 5, median + 1000))
  if (!spike) return null
  return (
    `${spike.month} Actual Volume is ${spike.actualVolume}, much higher than nearby months. ` +
    `You can save it, but check this value before relying on the forecast.`
  )
}

export function monthlyDailyMismatchWarning(
  monthly: MonthlyVolumeHintRow[],
  daily: DailyVolumeHintRow[],
): string | null {
  const dailyByMonth = new Map<string, { total: number; days: number }>()
  for (const row of filledDaily(daily)) {
    const month = row.volumeDate.slice(0, 7)
    const current = dailyByMonth.get(month) ?? { total: 0, days: 0 }
    current.total += Number(row.actualVolume)
    current.days += 1
    dailyByMonth.set(month, current)
  }
  for (const row of filledMonthly(monthly)) {
    const dailyMonth = dailyByMonth.get(row.month)
    if (!dailyMonth || dailyMonth.days < 20) continue
    const monthlyValue = Number(row.actualVolume)
    const diff = Math.abs(monthlyValue - dailyMonth.total)
    if (diff > Math.max(1, 0.2 * Math.max(monthlyValue, dailyMonth.total))) {
      return (
        `${row.month} monthly Actual is ${monthlyValue}, and the daily total for that month is ${dailyMonth.total}. ` +
        `Check Monthly and Daily Volume Input.`
      )
    }
  }
  return null
}

export function sizingConfirmMethodNote(
  monthlyCount: number,
  dailyCount: number,
): string {
  const monthly =
    monthlyCount >= MONTHLY_SEASONAL_MIN
      ? 'Monthly forecast will use the seasonal model.'
      : 'Monthly history is short, so this run will use a baseline forecast.'
  if (dailyCount <= 0) return monthly
  const daily =
    dailyCount >= DAILY_SEASONAL_MIN
      ? 'Daily forecast will use the seasonal model.'
      : 'Daily history is short, so this run will use a baseline forecast.'
  return `${monthly} ${daily}`
}

export function forecastNoticeFromBundle(bundle: {
  monthly?: { message?: string | null } | null
  daily?: { message?: string | null } | null
} | null): string | null {
  if (!bundle) return null
  const parts = [bundle.monthly?.message, bundle.daily?.message].filter(
    (value): value is string => Boolean(value && value.trim()),
  )
  return parts.length > 0 ? parts.join(' ') : null
}
