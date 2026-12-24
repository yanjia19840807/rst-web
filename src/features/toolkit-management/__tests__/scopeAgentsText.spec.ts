import { describe, expect, it } from 'vitest'

import { scopeAgentsEmptyText, scopeAgentsHint } from '../scopeAgentsText'

describe('scopeAgentsText', () => {
  it('asks for PL3 before the list is ready', () => {
    expect(scopeAgentsEmptyText(undefined, false)).toContain('Select PL3')
  })

  it('explains empty reasons without naming the data source', () => {
    expect(
      scopeAgentsEmptyText(
        {
          sourceMode: 'TIMESHEET',
          processInScope: false,
          emptyReason: 'PROCESS_OUT_OF_SCOPE',
          items: [],
          page: 1,
          pageSize: 10,
          total: 0,
          totalPages: 1,
        },
        true,
      ),
    ).toContain('current process scope')
    expect(
      scopeAgentsEmptyText(
        {
          sourceMode: 'MYHR_SKPI',
          processInScope: false,
          emptyReason: 'PROCESS_OUT_OF_SCOPE',
          items: [],
          page: 1,
          pageSize: 10,
          total: 0,
          totalPages: 1,
        },
        true,
      ),
    ).toContain('current process scope')
    expect(scopeAgentsHint()).toContain('current reporting line')
    expect(scopeAgentsHint()).not.toMatch(/Timesheet|MyHR|SKPI/)
  })
})
