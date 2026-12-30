import { describe, expect, it } from 'vitest'

import {
  computeTmsRatio,
  formatTmsRatioPercent,
  TMS_RATIO_REASONS,
  TMS_RATIO_SOURCES,
  tmsRatioDescription,
  tmsRatioLabel,
} from '../tmsRatio'
import type { DailyVolume, ExerciseTmsSession, MonthlyVolume } from '../types'

function daily(volumeDate: string, actualVolume: number | null): DailyVolume {
  return {
    id: volumeDate,
    volumeDate,
    actualVolume,
    dailyAdjustmentRatio: null,
    sourceType: 'MANUAL',
  }
}

function monthly(month: string, actualVolume: number | null): MonthlyVolume {
  return {
    id: month,
    month,
    actualVolume,
    commercialRatio: null,
    sourceType: 'MANUAL',
  }
}

function session(processedVolume: number, included = true): ExerciseTmsSession {
  return {
    sessionNo: `TMS-${processedVolume}`,
    reference: '',
    agentName: 'Agent',
    toolkitName: 'Toolkit',
    subtaskName: 'Subtask',
    processedVolume,
    netDurationSeconds: 100,
    remarks: null,
    cycleTimeSeconds: 10,
    zScore: 0,
    included,
    exclusionReason: null,
    startedAt: '2026-08-01T09:00:00Z',
    endedAt: '2026-08-01T09:02:00Z',
  }
}

describe('computeTmsRatio', () => {
  it('falls back to monthly average when a TMS period date has no Daily actuals', () => {
    const result = computeTmsRatio({
      tmsFrom: '2026-08-01',
      tmsTo: '2026-08-03',
      daily: [daily('2026-08-01', 10), daily('2026-08-03', 10)],
      monthly: [monthly('2026-08', 310)],
      sessions: [session(15)],
    })
    expect(result?.reason).toBe(TMS_RATIO_REASONS.belowThreshold)
    expect(result?.denominatorSource).toBe(TMS_RATIO_SOURCES.monthlyAverage)
    expect(result?.monthlyMonthCount).toBe(1)
    expect(result?.missingDateCount).toBe(1)
    expect(result?.dailyVolumeSum).toBe(30)
    expect(result?.ratio).toBe(0.5)
    expect(tmsRatioLabel(result)).toBe('50.00%')
    expect(tmsRatioDescription(result)).toContain('Using 1-month average')
  })

  it('cannot compute when Daily does not cover the period and monthly is missing', () => {
    const result = computeTmsRatio({
      tmsFrom: '2026-08-01',
      tmsTo: '2026-08-03',
      daily: [daily('2026-08-01', 10), daily('2026-08-03', 10)],
      sessions: [session(12)],
    })
    expect(result?.reason).toBe(TMS_RATIO_REASONS.monthlyVolumeMissing)
    expect(result?.ratio).toBeNull()
    expect(result?.missingDateCount).toBe(1)
    expect(tmsRatioLabel(result)).toBe('—')
  })

  it('treats zero Daily actual as present data and does not fall back', () => {
    const result = computeTmsRatio({
      tmsFrom: '2026-08-01',
      tmsTo: '2026-08-02',
      daily: [daily('2026-08-01', 20), daily('2026-08-02', 0)],
      monthly: [monthly('2026-08', 999)],
      sessions: [session(16)],
    })
    expect(result?.reason).toBe(TMS_RATIO_REASONS.ok)
    expect(result?.denominatorSource).toBe(TMS_RATIO_SOURCES.daily)
    expect(result?.ratio).toBe(0.8)
    expect(tmsRatioDescription(result)).toContain('Using Daily')
  })

  it('uses at most the latest three monthly rows', () => {
    const result = computeTmsRatio({
      tmsFrom: '2026-08-01',
      tmsTo: '2026-08-03',
      daily: [],
      monthly: [
        monthly('2026-05', 9999),
        monthly('2026-06', 300),
        monthly('2026-07', 310),
        monthly('2026-08', 310),
      ],
      sessions: [session(30)],
    })
    expect(result?.monthlyMonthCount).toBe(3)
    expect(result?.dailyVolumeSum).toBe(30)
    expect(result?.ratio).toBe(1)
  })

  it('warns when the Daily ratio is below 80%', () => {
    const result = computeTmsRatio({
      tmsFrom: '2026-08-01',
      tmsTo: '2026-08-01',
      daily: [daily('2026-08-01', 100)],
      sessions: [session(50), session(10, false)],
    })
    expect(result?.reason).toBe(TMS_RATIO_REASONS.belowThreshold)
    expect(result?.tmsVolumeSum).toBe(50)
    expect(result?.ratio).toBe(0.5)
    expect(formatTmsRatioPercent(result?.ratio)).toBe('50.00%')
    expect(formatTmsRatioPercent(0.0148)).toBe('1.48%')
    expect(tmsRatioLabel(result)).toBe('50.00%')
  })
})
