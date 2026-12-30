import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import ValidationFindingsTable from '../ValidationFindingsTable.vue'
import type { ValidationFinding } from '../../types'

const mismatchFinding: ValidationFinding = {
  ruleCode: 'DAILY_VS_MONTHLY',
  severity: 'WARNING',
  detail: {
    reason: 'mismatch',
    comparedMonths: 1,
    mismatches: [{ month: '2026-09', daily: '98213', monthly: '111771' }],
  },
}

function dialog() {
  return document.body.querySelector('[role="dialog"]')
}

describe('ValidationFindingsTable', () => {
  it('opens mismatch months in a dialog from the detail link', async () => {
    const wrapper = mount(ValidationFindingsTable, {
      attachTo: document.body,
      props: { findings: [mismatchFinding] },
    })
    await flushPromises()

    expect(wrapper.text()).toContain('1 overlapping month do not match')
    expect(wrapper.find('details').exists()).toBe(false)
    expect(dialog()).toBeNull()

    const view = [...wrapper.findAll('button')].find((button) =>
      button.text().includes('View 1 month'),
    )
    expect(view).toBeTruthy()
    await view!.trigger('click')
    await flushPromises()

    const openDialog = dialog()
    expect(openDialog).not.toBeNull()
    expect(openDialog?.textContent).toContain('Daily vs monthly mismatch')
    expect(openDialog?.textContent).toContain('2026-09')
    expect(openDialog?.textContent).toContain('98,213.00')
    expect(openDialog?.textContent).toContain('111,771.00')

    const close = [...document.body.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Close'),
    )
    close?.click()
    await flushPromises()
    expect(dialog()).toBeNull()

    wrapper.unmount()
  })

  it('opens missing TMS Daily volume dates in a dialog from the detail link', async () => {
    const wrapper = mount(ValidationFindingsTable, {
      attachTo: document.body,
      props: {
        findings: [
          {
            ruleCode: 'TMS_RATIO',
            severity: 'WARNING',
            detail: {
              reason: 'incomplete-coverage',
              missingDateCount: 2,
              missingDates: ['2026-08-02', '2026-08-03'],
            },
          },
        ],
      },
    })
    await flushPromises()

    expect(wrapper.text()).toContain('2 days without Daily volume')
    expect(dialog()).toBeNull()

    const view = [...wrapper.findAll('button')].find((button) =>
      button.text().includes('View 2 days'),
    )
    expect(view).toBeTruthy()
    await view!.trigger('click')
    await flushPromises()

    const openDialog = dialog()
    expect(openDialog).not.toBeNull()
    expect(openDialog?.textContent).toContain('Missing Daily volume dates')
    expect(openDialog?.textContent).toContain('2026-08-02')
    expect(openDialog?.textContent).toContain('2026-08-03')

    const close = [...document.body.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Close'),
    )
    close?.click()
    await flushPromises()
    expect(dialog()).toBeNull()

    wrapper.unmount()
  })

  it('does not show a day link when missing dates were not stored', async () => {
    const wrapper = mount(ValidationFindingsTable, {
      props: {
        findings: [
          {
            ruleCode: 'TMS_RATIO',
            severity: 'WARNING',
            detail: { reason: 'incomplete-coverage', missingDateCount: 3 },
          },
        ],
      },
    })

    expect(wrapper.text()).toContain('3 days without Daily volume')
    expect(wrapper.text()).not.toContain('View')
    wrapper.unmount()
  })

  it('names the monthly average denominator when Daily does not cover the TMS period', async () => {
    const wrapper = mount(ValidationFindingsTable, {
      props: {
        findings: [
          {
            ruleCode: 'TMS_RATIO',
            severity: 'WARNING',
            detail: {
              reason: 'below-threshold',
              ratio: 0.5,
              denominatorSource: 'monthly-average',
              monthlyMonthCount: 3,
            },
          },
        ],
      },
    })

    expect(wrapper.text()).toContain('TMS ratio vs period volume')
    expect(wrapper.text()).toContain('monthly average, 3 months')
    expect(wrapper.text()).toContain('50.00%')
    expect(wrapper.text()).not.toContain('View')
    wrapper.unmount()
  })

  it('does not show a month link when overlapping months match', async () => {
    const wrapper = mount(ValidationFindingsTable, {
      props: {
        findings: [
          {
            ruleCode: 'DAILY_VS_MONTHLY',
            severity: 'OK',
            detail: { reason: 'matched', comparedMonths: 9, mismatches: [] },
          },
        ],
      },
    })

    expect(wrapper.text()).toContain('9 overlapping months match')
    expect(wrapper.text()).not.toContain('View')
    wrapper.unmount()
  })
})
