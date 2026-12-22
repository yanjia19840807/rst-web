import { describe, expect, it } from 'vitest'

import {
  dailyHistoryWarning,
  monthlyHistoryWarning,
  monthlyOutlierWarning,
  sizingConfirmMethodNote,
} from '../forecastHints'

describe('forecast history warnings', () => {
  it('asks for a counted number of extra months', () => {
    const warning = monthlyHistoryWarning([
      { month: '2026-11', actualVolume: 49000 },
      { month: '2026-12', actualVolume: 50500 },
    ])
    expect(warning).toContain('2 months')
    expect(warning).toContain('10 more months to reach 12')
    expect(warning).toContain('22 more months to reach 24')
  })

  it('asks for a counted number of extra days', () => {
    const warning = dailyHistoryWarning(
      Array.from({ length: 11 }, (_, index) => ({
        volumeDate: `2026-09-${String(index + 1).padStart(2, '0')}`,
        actualVolume: 10,
      })),
    )
    expect(warning).toContain('11 days')
    expect(warning).toContain('17 more days to reach 28')
  })

  it('flags a monthly spike without blocking save', () => {
    const warning = monthlyOutlierWarning([
      { month: '2026-06', actualVolume: 40000 },
      { month: '2026-07', actualVolume: 41000 },
      { month: '2026-08', actualVolume: 9999999 },
    ])
    expect(warning).toContain('9999999')
    expect(warning).toContain('You can save it')
  })

  it('names the method that the confirm dialog will use', () => {
    expect(sizingConfirmMethodNote(2, 11)).toContain('baseline forecast')
    expect(sizingConfirmMethodNote(36, 273)).toContain('seasonal model')
  })
})
