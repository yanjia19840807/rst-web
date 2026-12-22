import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { apiRequest } from '@/api/client'
import { consumeSessionExpiredRecovery, markSessionExpiredRecovery } from '@/auth/sso'

import TmsSessionWorkspace from '../components/TmsSessionWorkspace.vue'
import { clearTmsSessionDraft } from '../sessionDraft'
import type { TmsSession } from '../types'

vi.mock('@/api/client', () => ({
  apiRequest: vi.fn(),
  ApiError: class ApiError extends Error {
    status = 0
  },
}))

const running: TmsSession = {
  id: 'S1',
  toolkitId: 't1',
  toolkitName: 'Toolkit A',
  subtaskId: null,
  subtaskName: '',
  processedVolume: 1,
  reference: 'REF-1',
  remarks: '',
  status: 'running',
  startedAt: '2026-12-09T00:00:00Z',
  pausedAt: null,
  endedAt: null,
  netDurationSeconds: 3700,
}

function mockApi(session: TmsSession | null) {
  vi.mocked(apiRequest).mockImplementation((path: string) => {
    if (path === '/api/v1/tms/sessions/current') return Promise.resolve(session)
    if (path === '/api/v1/tms/summary') {
      return Promise.resolve({ sessionsToday: 0, totalVolume: 0, pausedSessions: 0 })
    }
    if (path === '/api/v1/toolkits') return Promise.resolve([])
    return Promise.resolve(null)
  })
}

function mountWorkspace() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return mount(TmsSessionWorkspace, {
    attachTo: document.body,
    global: { plugins: [pinia, [VueQueryPlugin, { queryClient }]] },
  })
}

afterEach(() => {
  consumeSessionExpiredRecovery()
  clearTmsSessionDraft()
  document.body.innerHTML = ''
})

describe('running session recovery prompt', () => {
  it('asks to continue, pause, or end after a signed-out recovery', async () => {
    mockApi(running)
    markSessionExpiredRecovery()
    const wrapper = mountWorkspace()
    await flushPromises()

    expect(document.body.textContent).toContain('Session still running')
    expect(document.body.textContent).toContain('Toolkit A')
    expect(document.body.textContent).toContain('Continue')
    expect(document.body.textContent).toContain('Pause')
    expect(document.body.textContent).toContain('End')
    expect(consumeSessionExpiredRecovery()).toBe(false)

    const dialog = document.querySelector('[role="alertdialog"]')
    const continueButton = [...(dialog?.querySelectorAll('button') ?? [])].find((button) =>
      button.textContent?.includes('Continue'),
    )
    continueButton?.click()
    await flushPromises()

    expect(document.querySelector('[role="alertdialog"]')).toBeNull()
    expect(document.body.textContent).toContain('Running')
    wrapper.unmount()
  })

  it('pauses from the prompt with the current form', async () => {
    mockApi(running)
    markSessionExpiredRecovery()
    const wrapper = mountWorkspace()
    await flushPromises()

    const dialog = document.querySelector('[role="alertdialog"]')
    const pauseButton = [...(dialog?.querySelectorAll('button') ?? [])].find((button) =>
      button.textContent?.trim() === 'Pause',
    )
    pauseButton?.click()
    await flushPromises()

    expect(apiRequest).toHaveBeenCalledWith(
      '/api/v1/tms/sessions/S1/pause',
      expect.objectContaining({ method: 'POST' }),
    )
    wrapper.unmount()
  })

  it('asks to continue, pause, or end when a running session is already open', async () => {
    mockApi(running)
    const wrapper = mountWorkspace()
    await flushPromises()

    expect(document.body.textContent).toContain('Session still running')
    expect(document.body.textContent).toContain('Continue')
    wrapper.unmount()
  })

  it('loads the blocking session when start is rejected', async () => {
    const blocked = Object.assign(
      new Error(
        'Session TMS-S1-20261209-053F015A is still running. Pause or end it before starting another. (active-session-exists)',
      ),
      { code: 'active-session-exists', status: 409 },
    )
    vi.mocked(apiRequest).mockImplementation((path: string, init?: RequestInit) => {
      if (path === '/api/v1/tms/sessions/current') return Promise.resolve(null)
      if (path === '/api/v1/tms/summary') {
        return Promise.resolve({ sessionsToday: 0, totalVolume: 0, pausedSessions: 0 })
      }
      if (path === '/api/v1/toolkits') {
        return Promise.resolve([
          { id: 't1', name: 'Refund', enabled: true, subtasks: [] },
        ])
      }
      if (path === '/api/v1/tms/sessions' && init?.method === 'POST') return Promise.reject(blocked)
      if (path === '/api/v1/tms/sessions/TMS-S1-20261209-053F015A') return Promise.resolve(running)
      return Promise.resolve(null)
    })
    const wrapper = mountWorkspace()
    await flushPromises()

    await wrapper.get('#session-toolkit').setValue('t1')
    await flushPromises()

    const start = [...document.querySelectorAll('button')].find((button) =>
      button.textContent?.trim() === 'Start',
    )
    expect(start?.hasAttribute('disabled')).toBe(false)
    start?.click()
    await vi.waitFor(() => {
      expect(document.body.textContent).toContain('Session still running')
    })
    expect(apiRequest).toHaveBeenCalledWith('/api/v1/tms/sessions/TMS-S1-20261209-053F015A')
    wrapper.unmount()
  })

  it('drops the flag when nothing is running', async () => {
    mockApi(null)
    markSessionExpiredRecovery()
    const wrapper = mountWorkspace()
    await flushPromises()

    expect(document.body.textContent).not.toContain('Session still running')
    expect(consumeSessionExpiredRecovery()).toBe(false)
    wrapper.unmount()
  })
})
