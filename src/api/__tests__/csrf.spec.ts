import { afterEach, describe, expect, it, vi } from 'vitest'

import { apiHeaders, apiRequest } from '../client'

function clearCsrfCookie() {
  document.cookie = 'XSRF-TOKEN=; Max-Age=0; path=/'
}

afterEach(() => {
  clearCsrfCookie()
  vi.unstubAllGlobals()
})

describe('CSRF request header', () => {
  it('copies the readable XSRF-TOKEN cookie onto API headers', () => {
    document.cookie = 'XSRF-TOKEN=plain-token; path=/'

    expect(apiHeaders().get('X-XSRF-TOKEN')).toBe('plain-token')
  })

  it('sends the CSRF header on mutating API calls', async () => {
    document.cookie = 'XSRF-TOKEN=plain-token; path=/'
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 204,
      }),
    )

    await apiRequest('/api/v1/tms/sessions/S1/pause', { method: 'POST' })

    expect(fetch).toHaveBeenCalledWith(
      '/api/v1/tms/sessions/S1/pause',
      expect.objectContaining({
        credentials: 'include',
        headers: expect.any(Headers),
      }),
    )
    const headers = vi.mocked(fetch).mock.calls[0]?.[1]?.headers as Headers
    expect(headers.get('X-XSRF-TOKEN')).toBe('plain-token')
  })
})
