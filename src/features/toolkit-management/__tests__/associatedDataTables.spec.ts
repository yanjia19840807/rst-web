import { describe, expect, it } from 'vitest'

import type { SupportItem } from '@/features/exercise-management/types/associatedData'

import { clampPage, slicePage, sortSupportRows } from '../associatedDataTables'

function support(partial: Partial<SupportItem> & Pick<SupportItem, 'id' | 'category' | 'activity'>): SupportItem {
  return {
    lineageId: partial.id,
    categoryId: null,
    frequencyCode: 'MONTHLY',
    volume: 1,
    unitOfMeasure: 'Cases',
    workloadPerUnitMinutes: 1,
    annualMultiplier: 12,
    workloadPerYearHours: 1,
    supportFte: 0.1,
    comments: null,
    ...partial,
  }
}

describe('associated data tables', () => {
  it('pages rows and clamps an overflow page', () => {
    expect(slicePage(['a', 'b', 'c', 'd'], 2, 2)).toEqual(['c', 'd'])
    expect(clampPage(4, 18, 10)).toBe(2)
    expect(clampPage(1, 0, 10)).toBe(1)
  })

  it('defaults Support to Category then Activity, and sorts FTE descending first', () => {
    const rows = [
      support({ id: '2', category: 'Ops', activity: 'B', supportFte: 0.2 }),
      support({ id: '1', category: 'Comm', activity: 'A', supportFte: 0.8 }),
      support({ id: '3', category: 'Ops', activity: 'A', supportFte: 0.4 }),
    ]
    expect(sortSupportRows(rows, null).map((row) => row.id)).toEqual(['1', '3', '2'])
    expect(sortSupportRows(rows, { id: 'supportFte', direction: 'desc' }).map((row) => row.id)).toEqual([
      '1',
      '3',
      '2',
    ])
  })
})
