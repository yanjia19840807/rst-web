import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  applyDevIdentityHeaders,
  captureDevIdentityFromQuery,
  clearDevIdentity,
  DEV_CCGID_HEADER,
  DEV_ROLE_HEADER,
  markDevIdentityEstablished,
  writeDevIdentity,
} from '../dev-identity'

vi.mock('../sso', () => ({
  isSsoEnabled: () => true,
}))

afterEach(() => {
  clearDevIdentity()
})

describe('URL identity session headers', () => {
  it('sends identity headers only while the URL login is being established', () => {
    expect(captureDevIdentityFromQuery({ ccgid: 'ADMIN001', role: 'ADMIN' })).toBe(true)

    const pending = new Headers()
    applyDevIdentityHeaders(pending)
    expect(pending.get(DEV_CCGID_HEADER)).toBe('ADMIN001')
    expect(pending.get(DEV_ROLE_HEADER)).toBe('ADMIN')

    markDevIdentityEstablished()

    const established = new Headers()
    applyDevIdentityHeaders(established)
    expect(established.get(DEV_CCGID_HEADER)).toBeNull()
    expect(established.get(DEV_ROLE_HEADER)).toBeNull()
  })

  it('does not revive an expired session from stored identity alone', () => {
    writeDevIdentity({ ccgid: 'ADMIN001', role: 'ADMIN' })

    const headers = new Headers()
    applyDevIdentityHeaders(headers)
    expect(headers.get(DEV_CCGID_HEADER)).toBeNull()
    expect(headers.get(DEV_ROLE_HEADER)).toBeNull()
  })
})
