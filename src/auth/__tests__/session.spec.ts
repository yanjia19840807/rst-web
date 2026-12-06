import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { clearDevIdentity, writeDevIdentity } from '../dev-identity'
import { useSessionStore } from '../session'

vi.mock('@/api/client', () => ({
  apiRequest: () => Promise.reject(new Error('offline')),
}))

afterEach(() => {
  clearDevIdentity()
})

describe('session test login', () => {
  it('applies the URL identity even when /me is offline', () => {
    setActivePinia(createPinia())
    writeDevIdentity({ ccgid: 'S00813982', role: 'SUPERVISOR' })

    const session = useSessionStore()
    session.applyLocalIdentity()

    expect(session.ccgid).toBe('S00813982')
    expect(session.roles).toEqual(['SUPERVISOR'])
    expect(session.displayName).toBe('CHEN Cindy')
    expect(session.hasPermission('exercise:manage')).toBe(true)
    expect(session.canManageDelegation).toBe(true)
    expect(session.canViewDelegation).toBe(true)
    expect(session.canManageTeamDelegation).toBe(true)
  })

  it('lets an SSO Local Transformation Head grant the seat they hold', () => {
    setActivePinia(createPinia())
    writeDevIdentity({ ccgid: 'S00683842', role: 'LOCAL_TRANSFORMATION_HEAD' })

    const session = useSessionStore()
    session.applyLocalIdentity()

    expect(session.roles).toEqual(['LOCAL_TRANSFORMATION_HEAD'])
    expect(session.canManageDelegation).toBe(true)
    expect(session.canManageTeamDelegation).toBe(true)
  })

  it('hides delegation when the only role is Governance or Admin', () => {
    setActivePinia(createPinia())
    writeDevIdentity({ ccgid: 'HO001', role: 'GOVERNANCE' })

    const governance = useSessionStore()
    governance.applyLocalIdentity()

    expect(governance.roles).toEqual(['GOVERNANCE'])
    expect(governance.canManageDelegation).toBe(false)
    expect(governance.canViewDelegation).toBe(false)
    expect(governance.canManageTeamDelegation).toBe(false)

    writeDevIdentity({ ccgid: 'ADMIN001', role: 'ADMIN' })
    governance.applyLocalIdentity()

    expect(governance.roles).toEqual(['ADMIN'])
    expect(governance.canManageDelegation).toBe(false)
    expect(governance.canViewDelegation).toBe(false)
    expect(governance.canManageTeamDelegation).toBe(false)
  })

  it('hides delegation management when the caller is only an Agent', () => {
    setActivePinia(createPinia())
    writeDevIdentity({ ccgid: 'S00661142', role: 'AGENT' })

    const session = useSessionStore()
    session.applyLocalIdentity()

    expect(session.roles).toEqual(['AGENT'])
    expect(session.canManageDelegation).toBe(false)
    expect(session.canViewDelegation).toBe(true)
    expect(session.canManageTeamDelegation).toBe(false)
  })

  it('stays unsigned when the URL did not name both ccgid and role', () => {
    setActivePinia(createPinia())
    const session = useSessionStore()
    session.applyLocalIdentity()

    expect(session.user).toBeNull()
    expect(session.ccgid).toBe('')
    expect(session.roles).toEqual([])
    expect(session.hasPermission('timesheet:sync')).toBe(false)
  })

  it('builds a single-line position delegation banner with the occupant', () => {
    setActivePinia(createPinia())
    const session = useSessionStore()
    session.user = {
      ccgid: 'S00813982',
      displayName: 'CHEN Cindy',
      email: 's00813982@dev.local',
      roles: ['SUPERVISOR'],
      scopes: ['SELF'],
      actor: { ccgid: 'S00813982', displayName: 'CHEN Cindy' },
      delegationId: '11111111-1111-1111-1111-111111111111',
      delegatedPositionId: '175344',
      delegatedPositionRoles: ['SUPERVISOR'],
      delegatedOccupantName: 'WU Rongchan',
    }

    expect(session.delegationBanner).toBe(
      'You are a delegate for position 175344 · Supervisor, currently held by WU Rongchan.',
    )
  })
})
