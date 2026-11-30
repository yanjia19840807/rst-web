import { describe, expect, it } from 'vitest'

import { nextSessionSort, SESSION_SORT_DEFAULT } from '../sessionSort'

describe('nextSessionSort', () => {
  it('starts names ascending and times descending', () => {
    expect(nextSessionSort(SESSION_SORT_DEFAULT, 'toolkitName')).toEqual({
      id: 'toolkitName',
      direction: 'asc',
    })
    expect(nextSessionSort(SESSION_SORT_DEFAULT, 'duration')).toEqual({
      id: 'duration',
      direction: 'desc',
    })
  })

  it('flips the active column', () => {
    expect(nextSessionSort({ id: 'startedAt', direction: 'desc' }, 'startedAt')).toEqual({
      id: 'startedAt',
      direction: 'asc',
    })
  })
})
