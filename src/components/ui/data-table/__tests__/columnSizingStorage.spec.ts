import { afterEach, describe, expect, it } from 'vitest'

import {
  COLUMN_LAYOUT_STORAGE_PREFIX,
  mergeColumnSizes,
  readColumnSizes,
  storedColumnSizes,
  writeColumnSizes,
} from '../columnSizingStorage'

const storageId = 'agent-completed-sessions'

afterEach(() => {
  localStorage.removeItem(`${COLUMN_LAYOUT_STORAGE_PREFIX}${storageId}`)
})

describe('column sizing storage', () => {
  it('round-trips finite column widths and drops invalid entries', () => {
    writeColumnSizes(storageId, { name: 180.4, status: 48 })
    localStorage.setItem(
      `${COLUMN_LAYOUT_STORAGE_PREFIX}${storageId}`,
      JSON.stringify({ name: 180.4, status: 48, notes: 'wide', gone: 0 }),
    )

    expect(readColumnSizes(storageId)).toEqual({ name: 180, status: 48 })
  })

  it('removes the key when nothing is saved', () => {
    writeColumnSizes(storageId, { name: 120 })
    writeColumnSizes(storageId, {})

    expect(localStorage.getItem(`${COLUMN_LAYOUT_STORAGE_PREFIX}${storageId}`)).toBeNull()
  })

  it('keeps saved columns and fills new columns from the measured width', () => {
    expect(
      mergeColumnSizes(['name', 'city'], { name: 220 }, { name: 140, city: 96 }),
    ).toEqual({ name: 220, city: 96 })
  })

  it('leaves the table automatic when nothing usable is saved', () => {
    expect(mergeColumnSizes(['name'], {}, { name: 140 })).toBeNull()
    expect(mergeColumnSizes(['name'], { name: 220 }, { name: 140 }, new Set(['name']))).toBeNull()
  })

  it('drops a released column and keeps hidden columns', () => {
    expect(
      storedColumnSizes(
        { name: 220, status: 80, archived: 100 },
        ['name', 'status'],
        { name: 240, status: 90 },
        new Set(['status']),
      ),
    ).toEqual({ name: 240, archived: 100 })
  })
})
