import { beforeEach, describe, expect, it, vi } from 'vitest'

import { markSessionExpiredRecovery, redirectToSso } from '@/auth/sso'

import { apiRequest } from '../client'

vi.mock('@/auth/sso', () => ({
  isSsoEnabled: () => true,
  isSsoCallbackFailed: () => false,
  markSessionExpiredRecovery: vi.fn(),
  redirectToSso: vi.fn(),
}))

beforeEach(() => {
  vi.mocked(markSessionExpiredRecovery).mockClear()
  vi.mocked(redirectToSso).mockClear()
})

describe('apiRequest session expiry', () => {
  it('marks a recovery before sending the browser to sign in', async () => {
    vi.stubGlobal('window', { location: { pathname: '/agent/tms' } })
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ title: 'Unauthorized' }),
      }),
    )

    await expect(apiRequest('/api/v1/tms/sessions/current')).rejects.toMatchObject({ status: 401 })
    expect(markSessionExpiredRecovery).toHaveBeenCalledOnce()
    expect(redirectToSso).toHaveBeenCalledWith('/agent/tms')
  })

  it('does not mark a recovery when the caller handles 401 itself', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ title: 'Unauthorized' }),
      }),
    )

    await expect(
      apiRequest('/api/v1/me', undefined, { redirectOnUnauthorized: false }),
    ).rejects.toMatchObject({ status: 401 })
    expect(markSessionExpiredRecovery).not.toHaveBeenCalled()
    expect(redirectToSso).not.toHaveBeenCalled()
  })

  it('treats an empty success body as no content', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        text: async () => '',
      }),
    )

    await expect(apiRequest('/api/v1/tms/sessions/current')).resolves.toBeNull()
  })
})
