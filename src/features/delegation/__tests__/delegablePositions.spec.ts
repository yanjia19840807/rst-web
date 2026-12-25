import { describe, expect, it } from 'vitest'

import { delegablePositions, type PositionAssignment } from '../types'

function position(positionId: string, roles: string[]): PositionAssignment {
  return { positionId, roles, occupantName: null, occupantCcgid: null, delegations: [] }
}

describe('delegablePositions', () => {
  it('leaves out positions without a role', () => {
    const rows = [position('P1', ['AGENT']), position('P2', []), position('P3', ['SUPERVISOR'])]

    expect(delegablePositions(rows).map((row) => row.positionId)).toEqual(['P1', 'P3'])
  })
})
