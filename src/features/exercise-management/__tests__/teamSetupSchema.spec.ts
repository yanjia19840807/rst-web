import { describe, expect, it } from 'vitest'

import {
  emptyTeamSetupForm,
  slaHoursToMinutes,
  slaMinutesToHours,
  teamSetupFormSchema,
  toTeamSetupRequest,
} from '../schemas/teamSetup'

describe('teamSetupFormSchema', () => {
  it('accepts an empty draft', () => {
    expect(teamSetupFormSchema.safeParse(emptyTeamSetupForm()).success).toBe(true)
  })

  it('rejects negative headcount', () => {
    const result = teamSetupFormSchema.safeParse({
      ...emptyTeamSetupForm(),
      agentsLt6m: -1,
    })
    expect(result.success).toBe(false)
    if (result.success) return
    expect(result.error.issues.some((issue) => issue.path.join('.') === 'agentsLt6m')).toBe(true)
  })

  it('rejects a ratio above 100%', () => {
    const result = teamSetupFormSchema.safeParse({
      ...emptyTeamSetupForm(),
      availabilityRatio: 1.2,
    })
    expect(result.success).toBe(false)
    if (result.success) return
    expect(result.error.issues.some((issue) => issue.path.join('.') === 'availabilityRatio')).toBe(
      true,
    )
  })

  it('keeps midnight as an SLA clock value', () => {
    const result = teamSetupFormSchema.safeParse({
      ...emptyTeamSetupForm(),
      slaStartTime: '00:00',
      slaEndTime: '08:00',
    })
    expect(result.success).toBe(true)
    expect(
      toTeamSetupRequest({
        ...emptyTeamSetupForm(),
        slaStartTime: '00:00',
        slaEndTime: '08:00',
      }),
    ).toMatchObject({
      slaStartTime: '00:00',
      slaEndTime: '08:00',
    })
  })

  it('rejects identical SLA clock start and end', () => {
    const result = teamSetupFormSchema.safeParse({
      ...emptyTeamSetupForm(),
      slaStartTime: '12:00',
      slaEndTime: '12:00:00',
    })
    expect(result.success).toBe(false)
    if (result.success) return
    expect(result.error.issues.some((issue) => issue.path.join('.') === 'slaEndTime')).toBe(true)
  })

  it('accepts an overnight SLA clock window', () => {
    const result = teamSetupFormSchema.safeParse({
      ...emptyTeamSetupForm(),
      slaStartTime: '18:00',
      slaEndTime: '09:00',
    })
    expect(result.success).toBe(true)
  })

  it('requires both SLA clock times when one is set', () => {
    const result = teamSetupFormSchema.safeParse({
      ...emptyTeamSetupForm(),
      slaStartTime: '08:00',
    })
    expect(result.success).toBe(false)
    if (result.success) return
    expect(result.error.issues.some((issue) => issue.path.join('.') === 'slaEndTime')).toBe(true)
  })

  it('converts SLA turntime between hours and minutes', () => {
    expect(slaMinutesToHours(480)).toBe(8)
    expect(slaHoursToMinutes(8)).toBe(480)
    expect(
      toTeamSetupRequest({ ...emptyTeamSetupForm(), slaTurnaroundHours: 8 }).slaTurnaroundMinutes,
    ).toBe(480)
  })

  it('accepts a complete working draft', () => {
    const result = teamSetupFormSchema.safeParse({
      ...emptyTeamSetupForm(),
      agentsGt48m: 10,
      slaType: 'BUSINESS_HOURS',
      slaStartTime: '08:00',
      slaEndTime: '17:00',
      availabilityRatio: 0.85,
      slaTargetRatio: 0.9,
    })
    expect(result.success).toBe(true)
  })
})
