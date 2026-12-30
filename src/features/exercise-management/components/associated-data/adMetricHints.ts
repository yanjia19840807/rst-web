/** Short calculation notes for Associated Data calculated metrics. */
export const AD_METRIC_HINTS = {
  dailyCapacityPerAgent:
    'Working hours/day × availability × 3600 ÷ cycle time.',
  workingDays:
    'NETWORKDAYS for the sizing year from the weekend code. Holidays are excluded.',
  medianCycleTime:
    'Median of included TMS sessions. If Combine Subtask Time is Yes, subtask medians are summed.',
  productionSupportFte:
    'Sum of registry FTE. Each row is Hours/year ÷ annual capacity hours.',
  annualSupportHours:
    'Sum of Hours/year. Hours/year = volume × mins/unit × frequency multiplier ÷ 60.',
  holidayWeekendDays: 'Count of Holiday and Weekend dates.',
  makeupDays: 'Count of Normal makeup dates.',
  monthVolume: 'Sum of monthly actual volume.',
  dailyVolume: 'Sum of daily actual volume.',
  slotVolume: 'Sum of per-slot actual volume.',
} as const
