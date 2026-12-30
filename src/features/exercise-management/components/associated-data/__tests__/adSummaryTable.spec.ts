import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import AdSummaryTable from '../AdSummaryTable.vue'

describe('AdSummaryTable', () => {
  it('opens a calculation hint from the TMS ratio info button', async () => {
    const wrapper = mount(AdSummaryTable, {
      attachTo: document.body,
      props: {
        rows: [
          {
            key: 'tmsRatio',
            label: 'TMS ratio (%)',
            value: '80.00%',
            hint: 'TMS ÷ period volume. Using Daily.',
          },
        ],
      },
    })
    await flushPromises()

    const info = wrapper.get('button[aria-label="TMS ratio (%) info"]')
    await info.trigger('click')
    await flushPromises()

    const popover = document.body.querySelector('[data-slot="popover-content"]')
    expect(popover?.textContent).toContain('TMS ÷ period volume')
    expect(popover?.textContent).toContain('Using Daily')

    wrapper.unmount()
  })
})
