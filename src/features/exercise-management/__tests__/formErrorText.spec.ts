import { describe, expect, it } from 'vitest'

import { formErrorText } from '../formErrorText'

describe('formErrorText', () => {
  it('returns each field message', () => {
    expect(
      formErrorText({
        name: 'Enter a scenario name.',
        shifts: [{ startTime: 'Start time is required.' }],
      }),
    ).toBe('Enter a scenario name. Start time is required.')
  })

  it('returns undefined when the form has no message', () => {
    expect(formErrorText({})).toBeUndefined()
    expect(formErrorText(null)).toBeUndefined()
  })
})