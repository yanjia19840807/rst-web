import { describe, expect, it } from 'vitest'

import { pendingSwitchBody, pendingSwitchTitle, previewFilesText, readyToSwitch } from '../centerSwitch'
import type { CenterSource } from '../types'

const pending: CenterSource = {
  center: 'GBS CHINA',
  mode: 'TIMESHEET',
  pendingMode: 'MYHR_SKPI',
  pendingOrgReady: false,
  pendingKpiReady: false,
}

describe('center switch', () => {
  it('names the files a pending center waits for', () => {
    expect(pendingSwitchTitle(pending)).toBe('GBS CHINA is waiting for MyHR and SKPI')
    expect(pendingSwitchBody(pending)).toContain('Still reading Timesheet.')
    expect(pendingSwitchTitle({ ...pending, pendingOrgReady: true })).toBe(
      'GBS CHINA is waiting for SKPI',
    )
    expect(
      pendingSwitchTitle({
        ...pending,
        mode: 'MYHR_SKPI',
        pendingMode: 'TIMESHEET',
        pendingKpiReady: true,
      }),
    ).toBe('GBS CHINA is waiting for Daily')
  })

  it('is ready only when both files have synced', () => {
    const ready = { ...pending, pendingOrgReady: true, pendingKpiReady: true }
    expect(readyToSwitch(ready)).toBe(true)
    expect(pendingSwitchTitle(ready)).toBe('GBS CHINA is ready to switch to MyHR + SKPI')
    expect(pendingSwitchBody(ready)).toContain('Preview the impact')
    expect(readyToSwitch({ ...pending, pendingOrgReady: true })).toBe(false)
    expect(readyToSwitch({ ...pending, pendingMode: null })).toBe(false)
    expect(pendingSwitchTitle({ ...pending, pendingMode: null })).toBe('')
  })

  it('shows the period or the date of each compared file', () => {
    expect(
      previewFilesText([
        { kind: 'MYHR', syncDate: '2026-11-27', period: null },
        { kind: 'SHARED_KPI', syncDate: '2026-10-31', period: '202610' },
      ]),
    ).toBe('MyHR 2026-11-27, SKPI 202610')
  })
})
