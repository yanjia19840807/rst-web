import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import AdMetric from '../AdMetric.vue'

describe('AdMetric', () => {
  it('shows the calculation hint as description text under the value', () => {
    const wrapper = mount(AdMetric, {
      props: {
        label: 'Working days (days)',
        value: '261.00',
        hint: 'NETWORKDAYS for the sizing year from the weekend code.',
      },
    })

    expect(wrapper.text()).toContain('NETWORKDAYS for the sizing year')
    expect(wrapper.find('button[aria-label="Working days (days) info"]').exists()).toBe(false)
  })
})
