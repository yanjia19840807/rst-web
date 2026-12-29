import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'

import { apiRequest } from '@/api/client'
import { useCenterCatalogStore } from '@/catalog/centerCatalog'

import AuditLog from '../components/AuditLog.vue'
import { auditActionsFor } from '../types'

vi.mock('@/api/client', () => ({
  apiRequest: vi.fn<(path: string, init?: RequestInit) => Promise<unknown>>(),
  ApiError: class ApiError extends Error {
    status = 0
  },
}))

function mountLog() {
  vi.mocked(apiRequest).mockResolvedValue({
    items: [],
    page: 1,
    pageSize: 10,
    total: 0,
    totalPages: 0,
  })
  const pinia = createPinia()
  setActivePinia(pinia)
  useCenterCatalogStore().hydrate([{ center: 'GBS CHINA', timeZone: 'Asia/Shanghai' }])
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return mount(AuditLog, {
    global: { plugins: [pinia, [VueQueryPlugin, { queryClient }]] },
  })
}

function optionLabels(select: HTMLSelectElement) {
  return [...select.options].map((option) => option.text)
}

describe('audit filters', () => {
  it('searches the last 30 days by default', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 29, 13, 0))
    try {
      const wrapper = mountLog()
      await flushPromises()

      expect(wrapper.get('[aria-label="From"]').text()).toBe('2026-11-30')
      expect(wrapper.get('[aria-label="To"]').text()).toBe('2026-12-29')
    } finally {
      vi.useRealTimers()
    }
  })

  it('keeps an empty date range empty', async () => {
    const wrapper = mountLog()
    await flushPromises()

    expect(wrapper.get('[aria-label="From"]').text()).toMatch(/\d{4}-\d{2}-\d{2}/)

    for (const label of ['From', 'To']) {
      wrapper
        .get(`[aria-label="${label}"]`)
        .element.parentElement?.querySelector<HTMLButtonElement>('[aria-label="Clear date"]')
        ?.click()
    }
    await flushPromises()
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.get('[aria-label="From"]').text()).toBe('From')
    expect(wrapper.get('[aria-label="To"]').text()).toBe('To')
    const paths = vi.mocked(apiRequest).mock.calls.map((call) => String(call[0]))
    expect(paths.at(-1)).not.toContain('from=')
    expect(paths.at(-1)).not.toContain('to=')
  })

  it('leaves a single cleared date empty after search', async () => {
    const wrapper = mountLog()
    await flushPromises()
    const toText = wrapper.get('[aria-label="To"]').text()

    wrapper
      .get('[aria-label="From"]')
      .element.parentElement?.querySelector<HTMLButtonElement>('[aria-label="Clear date"]')
      ?.click()
    await flushPromises()
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.get('[aria-label="From"]').text()).toBe('From')
    expect(wrapper.get('[aria-label="To"]').text()).toBe(toText)
    const path = String(vi.mocked(apiRequest).mock.calls.at(-1)?.[0])
    expect(path).not.toContain('from=')
    expect(path).toContain('to=')
  })

  it('clears both dates from the filter Clear button', async () => {
    const wrapper = mountLog()
    await flushPromises()

    const clear = wrapper.findAll('button').find((button) => button.text() === 'Clear')
    await clear?.trigger('click')
    await flushPromises()

    expect(wrapper.get('[aria-label="From"]').text()).toBe('From')
    expect(wrapper.get('[aria-label="To"]').text()).toBe('To')
    const paths = vi.mocked(apiRequest).mock.calls.map((call) => String(call[0]))
    expect(paths.at(-1)).not.toContain('from=')
    expect(paths.at(-1)).not.toContain('to=')
  })

  it('limits actions to the selected object type', async () => {
    const wrapper = mountLog()
    await flushPromises()
    const [objectType, action] = wrapper.findAll('select')

    await objectType?.setValue('EXERCISE')
    expect(optionLabels(action!.element as HTMLSelectElement)).toEqual([
      'All',
      'Create',
      'Update',
      'Delete',
      'Submit',
      'Approve',
      'Return',
    ])

    await action?.setValue('APPROVE')
    await objectType?.setValue('TMS_SESSION')
    await flushPromises()

    expect((action!.element as HTMLSelectElement).value).toBe('')
    expect(optionLabels(action!.element as HTMLSelectElement)).toEqual([
      'All',
      'Create',
      'Update',
      'Delete',
      'Disable',
      'Enable',
      'Pause',
      'Resume',
      'End',
      'Discard',
    ])
    expect(auditActionsFor('DELEGATION').map((item) => item.value)).toEqual([
      'CREATE',
      'DISABLE',
      'REVOKE',
    ])
    expect(auditActionsFor('').map((item) => item.value)).toHaveLength(16)
  })
})
