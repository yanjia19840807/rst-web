import { describe, expect, it } from 'vitest'

import { distinctCommaTokens, joinCommaTokens } from '../commaTokens'

describe('customer country tokens', () => {
  it('keeps HONG KONG SAR, CHINA as one Referential country', () => {
    expect(distinctCommaTokens(['CHINA', 'HONG KONG SAR, CHINA', ' HONG KONG SAR, CHINA '])).toEqual([
      'CHINA',
      'HONG KONG SAR, CHINA',
    ])
    expect(joinCommaTokens(['HONG KONG SAR, CHINA'])).toBe('HONG KONG SAR, CHINA')
    expect(joinCommaTokens(['CHINA', 'HONG KONG SAR, CHINA'])).toBe('CHINA, HONG KONG SAR, CHINA')
  })
})
