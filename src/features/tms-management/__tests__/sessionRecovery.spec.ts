import { describe, expect, it } from 'vitest'

import {
  isActiveSessionConflict,
  recoverRunningSession,
  sessionNoFromConflict,
} from '../sessionRecovery'

describe('recoverRunningSession', () => {
  it('prompts whenever the loaded session is still running', () => {
    expect(recoverRunningSession('running')).toBe('prompt')
  })

  it('stays quiet when nothing is running', () => {
    expect(recoverRunningSession(null)).toBe('dismiss')
    expect(recoverRunningSession('paused')).toBe('dismiss')
    expect(recoverRunningSession('completed')).toBe('dismiss')
  })
})

describe('active session conflict', () => {
  it('reads the session number from the problem or the detail', () => {
    expect(isActiveSessionConflict({ code: 'active-session-exists' })).toBe(true)
    expect(isActiveSessionConflict({ code: 'document-session-exists' })).toBe(false)
    expect(sessionNoFromConflict({ sessionNo: ' TMS-1 ' })).toBe('TMS-1')
    expect(
      sessionNoFromConflict(
        new Error(
          'Session TMS-S00996149-20261209-053F015A is still running. Pause or end it before starting another.',
        ),
      ),
    ).toBe('TMS-S00996149-20261209-053F015A')
    expect(sessionNoFromConflict(new Error('Another session is still running.'))).toBeNull()
  })
})
