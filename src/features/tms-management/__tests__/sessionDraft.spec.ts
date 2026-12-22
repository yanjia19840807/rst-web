import { afterEach, describe, expect, it } from 'vitest'

import {
  clearTmsSessionDraft,
  readTmsSessionDraft,
  writeTmsSessionDraft,
} from '../sessionDraft'

afterEach(() => {
  clearTmsSessionDraft()
})

describe('TMS session draft', () => {
  it('returns the saved draft for the same agent', () => {
    writeTmsSessionDraft({
      ccgid: 'S1',
      sessionId: 'TMS-1',
      toolkitId: 't1',
      subtaskId: 'st1',
      processedVolume: 18,
      reference: 'CMA CN',
      remarks: 'note',
    })

    expect(readTmsSessionDraft('S1')).toEqual({
      ccgid: 'S1',
      sessionId: 'TMS-1',
      toolkitId: 't1',
      subtaskId: 'st1',
      processedVolume: 18,
      reference: 'CMA CN',
      remarks: 'note',
    })
  })

  it('ignores a draft saved for another agent', () => {
    writeTmsSessionDraft({
      ccgid: 'S1',
      sessionId: null,
      toolkitId: 't1',
      subtaskId: '',
      processedVolume: 18,
      reference: 'CMA CN',
      remarks: '',
    })

    expect(readTmsSessionDraft('S2')).toBeNull()
  })
})
