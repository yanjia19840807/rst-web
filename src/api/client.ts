import { applyDevIdentityHeaders, clearDevIdentity } from '@/auth/dev-identity'
import { DELEGATION_HEADER, notifyDelegationEnded, readDelegationId } from '@/auth/delegation'
import {
  isSsoCallbackFailed,
  isSsoEnabled,
  markSessionExpiredRecovery,
  redirectToSso,
} from '@/auth/sso'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || ''
const CSRF_COOKIE = 'XSRF-TOKEN'
const CSRF_HEADER = 'X-XSRF-TOKEN'

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly sessionNo?: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

type ProblemBody = {
  detail?: string
  title?: string
  type?: string
  sessionNo?: string
  requestId?: string
}

/**
 * Adds the number that finds this failure in the server log. The server puts it
 * in the body of errors it logged; any other 5xx still carries it as a header.
 */
export function withErrorId(message: string, response: Response, body?: unknown) {
  const id =
    (body as ProblemBody | null | undefined)?.requestId ??
    (response.status >= 500 ? response.headers?.get('X-Request-ID') : null)
  return id ? `${message} Error ID: ${id}` : message
}

function problemCode(type?: string) {
  if (!type) return undefined
  const marker = '/problems/'
  const index = type.lastIndexOf(marker)
  return index >= 0 ? type.slice(index + marker.length) : undefined
}

function readCookie(name: string) {
  if (typeof document === 'undefined') return undefined
  const prefix = `${name}=`
  for (const part of document.cookie.split(';')) {
    const trimmed = part.trim()
    if (!trimmed.startsWith(prefix)) continue
    const value = trimmed.slice(prefix.length)
    try {
      return decodeURIComponent(value)
    } catch {
      return value
    }
  }
  return undefined
}

function applyCsrfHeader(headers: Headers) {
  const token = readCookie(CSRF_COOKIE)
  if (token && !headers.has(CSRF_HEADER)) {
    headers.set(CSRF_HEADER, token)
  }
}

export function apiHeaders(init?: HeadersInit, options?: { json?: boolean }): Headers {
  const headers = new Headers(init)
  if (options?.json !== false && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  const delegationId = readDelegationId()
  if (delegationId && !headers.has(DELEGATION_HEADER)) {
    headers.set(DELEGATION_HEADER, delegationId)
  }
  applyDevIdentityHeaders(headers)
  applyCsrfHeader(headers)
  return headers
}

export async function apiRequest<T>(
  path: string,
  init?: RequestInit,
  options?: { redirectOnUnauthorized?: boolean },
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers: apiHeaders(init?.headers),
  })

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ProblemBody | null
    const code = problemCode(body?.type)
    if (response.status === 401 && isSsoEnabled()) {
      clearDevIdentity()
    }
    if (
      response.status === 401 &&
      options?.redirectOnUnauthorized !== false &&
      isSsoEnabled() &&
      !isSsoCallbackFailed() &&
      !path.startsWith('/api/sso/')
    ) {
      markSessionExpiredRecovery()
      redirectToSso(typeof window === 'undefined' ? '/' : window.location.pathname)
    }
    if (response.status === 403 && code === 'delegation-inactive') {
      notifyDelegationEnded()
    }
    const detail = body?.detail || body?.title || 'The request could not be completed.'
    const sessionNo = body?.sessionNo?.trim() || undefined
    const message = code ? `${detail} (${code})` : detail
    throw new ApiError(withErrorId(message, response, body), response.status, code, sessionNo)
  }

  if (response.status === 204) {
    return undefined as T
  }

  // No running session is a 200 with an empty body. Parsing that as JSON throws.
  // Return null, not undefined: TanStack Query treats undefined as a failed query.
  const text = await response.text()
  if (!text.trim()) return null as T
  return JSON.parse(text) as T
}
