import { afterEach, describe, expect, it, vi } from 'vitest'

import { apiRequest } from '../client'

function respond(status: number, body: object, requestId?: string) {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: false,
      status,
      headers: new Headers(requestId ? { 'X-Request-ID': requestId } : {}),
      json: () => Promise.resolve(body),
    }),
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Error ID', () => {
  it('shows the number the server put on a system error', async () => {
    respond(500, { detail: 'An unexpected error occurred.', requestId: 'abc123' }, 'abc123')

    await expect(apiRequest('/api/v1/exercises')).rejects.toThrow(
      'An unexpected error occurred. Error ID: abc123',
    )
  })

  it('uses the header when a 5xx has no number in its body', async () => {
    respond(503, { detail: 'Unavailable.' }, 'def456')

    await expect(apiRequest('/api/v1/exercises')).rejects.toThrow('Unavailable. Error ID: def456')
  })

  it('leaves a message the user can act on alone', async () => {
    respond(422, { detail: 'Region name is required.' }, 'abc123')

    await expect(apiRequest('/api/v1/admin/regions')).rejects.toThrow(/^Region name is required\.$/)
  })
})
