import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import TimesheetAlignmentAlert from '../components/TimesheetAlignmentAlert.vue'
import type { TimesheetAlignmentView } from '../types'

function alertText(outOfScope: boolean) {
  const alignment: TimesheetAlignmentView = {
    structuralDrift: true,
    outOfScope,
    currentMonthlySyncDate: '2026-11-30',
    currentDeliveryHc: 0,
    lines: [
      {
        carrier: 'ANL',
        site: 'Jakarta',
        customerCountry: 'Indonesia',
        missing: true,
        currentDeliveryHc: null,
      },
    ],
  }
  return mount(TimesheetAlignmentAlert, { props: { audience: 'approval', alignment } }).text()
}

describe('TimesheetAlignmentAlert', () => {
  it('names the Supervisor position or PL3 when the scope is gone', () => {
    const text = alertText(true)

    expect(text).toContain('The Supervisor position or PL3 is no longer valid for this Center.')
    expect(text).not.toContain('Shared KPI line')
    expect(text).not.toContain('ANL / Jakarta / Indonesia')
  })

  it('lists the KPI lines when only those left the scope', () => {
    const text = alertText(false)

    expect(text).toContain('1 Shared KPI line is no longer in the snapshot.')
    expect(text).toContain('ANL / Jakarta / Indonesia')
  })
})
