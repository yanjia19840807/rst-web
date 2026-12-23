import { describe, expect, it } from 'vitest'

import { formatImportKeyList, missingDateMessage, missingMonthMessage } from '../importPreviewKeys'

describe('formatImportKeyList', () => {
  it('returns None for empty lists', () => {
    expect(formatImportKeyList(undefined)).toBe('None')
    expect(formatImportKeyList([])).toBe('None')
  })

  it('collapses continuous months and dates into ranges', () => {
    expect(formatImportKeyList(['2026-11', '2026-12'])).toBe('2026-11 – 2026-12')
    expect(formatImportKeyList(['2026-12-30', '2026-12-31'])).toBe('2026-12-30 – 2026-12-31')
    expect(
      formatImportKeyList([
        '2026-12-20',
        '2026-12-21',
        '2026-12-22',
        '2026-12-23',
        '2026-12-24',
        '2026-12-25',
        '2026-12-26',
        '2026-12-27',
        '2026-12-28',
        '2026-12-29',
        '2026-12-30',
        '2026-12-31',
      ]),
    ).toBe('2026-12-20 – 2026-12-31')
  })

  it('keeps split Toolkit ranges and summarizes long lists', () => {
    expect(formatImportKeyList(['2026-01', '2026-02', '2026-05', '2026-06'])).toBe(
      '2026-01 – 2026-02, 2026-05 – 2026-06',
    )
    expect(
      formatImportKeyList([
        '2025-12',
        '2026-01',
        '2026-02',
        '2026-03',
        '2026-04',
        '2026-05',
        '2026-06',
        '2026-07',
        '2026-08',
        '2026-09',
        '2026-10',
        '2026-11',
        '2026-12',
      ]),
    ).toBe('13 (2025-12 – 2026-12)')
  })

  it('lists missing months and dates as ranges', () => {
    expect(missingMonthMessage(['2026-01', '2026-05'])).toBe(
      'Missing months: 2026-02 – 2026-04.',
    )
    expect(missingDateMessage(['2026-06-01', '2026-06-05'])).toBe(
      'Missing dates: 2026-06-02 – 2026-06-04.',
    )
  })
})
