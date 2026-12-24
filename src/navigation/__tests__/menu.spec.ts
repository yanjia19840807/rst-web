import { describe, expect, it } from 'vitest'

import { permissionsForRoles, type AppRole } from '@/auth/permissions'

import { isMenuItemActive, menuItems } from '../menu'

function visibleLabels(roles: readonly AppRole[]) {
  const allowed = new Set(permissionsForRoles(roles))
  return menuItems.filter((item) => allowed.has(item.permission)).map((item) => item.label)
}

describe('menu order', () => {
  it('shows TMS Session and Completed Sessions for Agent', () => {
    expect(visibleLabels(['AGENT'])).toEqual(['TMS Session', 'Completed Sessions'])
  })

  it('puts Global Dashboard first for HO, with reports after it', () => {
    expect(visibleLabels(['GOVERNANCE'])).toEqual([
      'Global Dashboard',
      'RST Repository',
      'Support Repository',
      'Benchmarking',
      'Clusters',
    ])
  })

  it('unions Supervisor, Sr Manager and Domain Head without agent or admin tools', () => {
    expect(visibleLabels(['SUPERVISOR', 'SR_MANAGER', 'DOMAIN_HEAD'])).toEqual([
      'Team TMS',
      'Toolkits',
      'Exercises',
      'Approval Queue',
    ])
  })

  it('puts Global Dashboard first and admin tools last for Admin', () => {
    expect(visibleLabels(['ADMIN'])).toEqual([
      'Global Dashboard',
      'RST Repository',
      'Support Repository',
      'Validation Workflow',
      'Benchmarking',
      'Clusters',
      'Source Data',
      'Support Categories',
      'Regions',
      'Audit',
      'Database backup',
    ])
  })
})

describe('report submission routes', () => {
  it('keeps the source report active and leaves the approval queue inactive', () => {
    const item = (label: string) => menuItems.find((entry) => entry.label === label)!
    expect(isMenuItemActive(item('RST Repository'), '/approver/repository/submissions/abc')).toBe(
      true,
    )
    expect(isMenuItemActive(item('Approval Queue'), '/approver/repository/submissions/abc')).toBe(
      false,
    )
    expect(
      isMenuItemActive(item('Support Repository'), '/approver/support-repository/submissions/abc'),
    ).toBe(true)
    expect(
      isMenuItemActive(
        item('Validation Workflow'),
        '/approver/validation-workflow/submissions/abc',
      ),
    ).toBe(true)
    expect(
      isMenuItemActive(item('RST Repository'), '/approver/support-repository/submissions/abc'),
    ).toBe(false)
  })

  it('keeps Completed Sessions active on agent session detail', () => {
    const item = (label: string) => menuItems.find((entry) => entry.label === label)!
    expect(isMenuItemActive(item('Completed Sessions'), '/agent/sessions/abc')).toBe(true)
    expect(isMenuItemActive(item('TMS Session'), '/agent/sessions/abc')).toBe(false)
    expect(isMenuItemActive(item('TMS Session'), '/agent/session')).toBe(true)
  })
})
