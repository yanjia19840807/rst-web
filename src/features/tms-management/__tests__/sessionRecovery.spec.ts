import { describe, expect, it } from 'vitest'

import { recoverRunningSession } from '../sessionRecovery'

describe('recoverRunningSession', () => {
  it('prompts only after a signed-out recovery when the current session is running', () => {
    expect(recoverRunningSession(true, 'running')).toBe('prompt')
  })

  it('drops the flag when the recovered visit has no running session', () => {
    expect(recoverRunningSession(true, null)).toBe('dismiss')
    expect(recoverRunningSession(true, 'paused')).toBe('dismiss')
  })

  it('ignores an ordinary visit', () => {
    expect(recoverRunningSession(false, 'running')).toBe('ignore')
    expect(recoverRunningSession(false, null)).toBe('ignore')
  })
})
