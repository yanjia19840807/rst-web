import { describe, expect, it } from 'vitest'

import {
  agentToolkitScopeHint,
  currentScopeSnapshot,
  missingHierarchyTitle,
  processMappingHint,
} from '../sourceCopy'

describe('sourceCopy', () => {
  it('uses the same business wording for every Center', () => {
    expect(processMappingHint()).toContain('Center hierarchy')
    expect(missingHierarchyTitle()).toBe('No organization data')
    expect(currentScopeSnapshot()).toContain('Shared KPI scope')
    expect(agentToolkitScopeHint()).toContain('current assignment')
    expect(processMappingHint()).not.toMatch(/Timesheet|MyHR|SKPI/)
    expect(agentToolkitScopeHint()).not.toMatch(/Timesheet|MyHR|SKPI/)
  })
})
