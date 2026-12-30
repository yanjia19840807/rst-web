import { describe, expect, it } from 'vitest'

import { issueCodeLabel } from '../issueCodes'

describe('issueCodeLabel', () => {
  it('sentence-cases catalog codes and keeps short tokens', () => {
    expect(issueCodeLabel('MISSING_FIELD')).toBe('Missing field')
    expect(issueCodeLabel('INVALID_HC')).toBe('Invalid HC')
    expect(issueCodeLabel('UNMAPPED_COUNTRY')).toBe('Unmapped country')
  })
})
