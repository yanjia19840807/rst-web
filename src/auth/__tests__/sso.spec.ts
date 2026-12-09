import { afterEach, describe, expect, it, vi } from 'vitest'

import { ApiError, apiRequest } from '@/api/client'

import {
  consumeSessionExpiredRecovery,
  consumeSignedOutLanding,
  consumeSsoCallbackError,
  isSsoEnabled,
  markSessionExpiredRecovery,
  markSignedOutLanding,
  redirectToSso,
  resetSsoCallbackFailure,
  SSO_AUTH_PATH,
  ssoErrorMessage,
} from '../sso'

afterEach(() => {
  resetSsoCallbackFailure()
  vi.unstubAllGlobals()
})

describe('SSO helpers', () => {
  it('is off in local/test builds', () => {
    expect(isSsoEnabled()).toBe(false)
  })

  it('redirects to /api/sso/auth', () => {
    const assign = vi.fn()
    vi.stubGlobal('window', { location: { assign, pathname: '/supervisor/toolkits' } })
    redirectToSso('/supervisor/toolkits')
    expect(assign).toHaveBeenCalledWith(
      `${SSO_AUTH_PATH}?return=${encodeURIComponent('/supervisor/toolkits')}`,
    )
  })

  it('blocks automatic redirect after a callback error until reset', () => {
    const assign = vi.fn()
    const replaceState = vi.fn()
    vi.stubGlobal('window', {
      location: {
        assign,
        search: '?ssoError=sso-role-missing',
        pathname: '/',
        hash: '',
      },
      history: { replaceState, state: null },
    })
    expect(consumeSsoCallbackError()).toBe('SSO role is missing.')
    redirectToSso()
    expect(assign).not.toHaveBeenCalled()
    resetSsoCallbackFailure()
    redirectToSso()
    expect(assign).toHaveBeenCalledWith(SSO_AUTH_PATH)
  })

  it('maps callback error codes to readable text', () => {
    expect(ssoErrorMessage('sso-timesheet-missing')).toBe(
      'CCGID is not in the active organization data.',
    )
    expect(ssoErrorMessage('sso-center-invalid')).toBe(
      'Center is missing or is not a known GBS Center.',
    )
    expect(ssoErrorMessage('sso-env-mismatch')).toBe('SSO role does not match this environment.')
  })

  it('remembers one signed-out recovery until the TMS page reads it', () => {
    const storage = new Map<string, string>()
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    })
    markSessionExpiredRecovery()
    expect(consumeSessionExpiredRecovery()).toBe(true)
    expect(consumeSessionExpiredRecovery()).toBe(false)
  })

  it('remembers a voluntary sign-out for one landing', () => {
    const storage = new Map<string, string>()
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    })
    markSignedOutLanding()
    expect(consumeSignedOutLanding()).toBe(true)
    expect(consumeSignedOutLanding()).toBe(false)
  })

  it('consumes ssoError from the URL', () => {
    const replaceState = vi.fn()
    vi.stubGlobal('window', {
      location: {
        search: '?ssoError=sso-center-invalid',
        pathname: '/',
        hash: '',
      },
      history: { replaceState, state: null },
    })
    expect(consumeSsoCallbackError()).toBe('Center is missing or is not a known GBS Center.')
    expect(replaceState).toHaveBeenCalled()
  })
})

describe('api client cookies', () => {
  it('sends credentials on API calls', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        json: async () => ({ title: 'failed' }),
      }),
    )

    await expect(apiRequest('/api/v1/me')).rejects.toBeInstanceOf(ApiError)
    expect(fetch).toHaveBeenCalledWith(
      '/api/v1/me',
      expect.objectContaining({ credentials: 'include' }),
    )
  })
})
