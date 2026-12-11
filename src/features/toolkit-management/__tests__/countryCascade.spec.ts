import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { apiRequest } from '@/api/client'

import { useToolkitEditor } from '../composables/useToolkitEditor'

vi.mock('vue-sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}))

vi.mock('@/api/client', () => ({
  apiRequest: vi.fn<(path: string, init?: RequestInit) => Promise<unknown>>(),
  ApiError: class ApiError extends Error {
    status = 0
  },
}))

const hongKong = {
  carrier: 'CMA CGM',
  site: 'CNCKG',
  customerCountry: 'HONG KONG SAR, CHINA',
  deliveryHc: 1.5,
}
const china = {
  carrier: 'CMA CGM',
  site: 'CNCKG',
  customerCountry: 'CHINA',
  deliveryHc: 2,
}

const candidateCalls: string[][] = []
let createdBody: { sharedKpiSelections?: Array<{ customerCountry: string }> } | null = null

function mockApi() {
  vi.mocked(apiRequest).mockImplementation(async (path, init) => {
    if (path.startsWith('/api/v1/timesheet/toolkit-hierarchy')) {
      return [
        {
          supervisorPositionId: 'POS-1',
          center: 'GBS CHINA',
          domain: 'CUSTOMER CARE',
          pl1: 'DOCUMENTATION',
          pl2: 'SERVICE DELIVERY EXPORT',
          pl3Code: '521',
          pl3Name: 'EXPORT DOC - STANDARD SCOPE',
        },
      ]
    }
    if (path.startsWith('/api/v1/timesheet/shared-kpi-candidates')) {
      const countries = new URL(path, 'http://local').searchParams.getAll('customerCountry')
      candidateCalls.push(countries)
      const lines = [china, hongKong].filter((line) => countries.includes(line.customerCountry))
      return {
        syncDate: '2026-06-01',
        customerCountries: ['CHINA', 'HONG KONG SAR, CHINA'],
        items: lines,
      }
    }
    if (path === '/api/v1/toolkits' && init?.method === 'POST') {
      createdBody = JSON.parse(String(init.body))
      return { id: 'tk-1' }
    }
    throw new Error(`unexpected ${path}`)
  })
}

function mountEditor() {
  let editor: ReturnType<typeof useToolkitEditor> | null = null
  const Host = defineComponent({
    setup() {
      editor = useToolkitEditor(undefined)
      return () => h('div')
    },
  })
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', name: 'supervisor-toolkits', component: { template: '<div />' } }],
  })
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const wrapper = mount(Host, {
    global: { plugins: [router, [VueQueryPlugin, { queryClient }]] },
  })
  return { editor: editor!, wrapper }
}

async function chooseHierarchy(editor: ReturnType<typeof useToolkitEditor>) {
  editor.center.value = 'GBS CHINA'
  editor.domain.value = 'CUSTOMER CARE'
  editor.pl1.value = 'DOCUMENTATION'
  editor.pl2.value = 'SERVICE DELIVERY EXPORT'
  editor.supervisorPositionId.value = 'POS-1'
  editor.pl3Code.value = '521'
  editor.name.value = 'Export HK'
  await flushPromises()
}

describe('customer country and Shared KPI cascade', () => {
  beforeEach(() => {
    candidateCalls.length = 0
    createdBody = null
    mockApi()
  })

  it('keeps HONG KONG SAR, CHINA whole from the country list through the saved line', async () => {
    const { editor, wrapper } = mountEditor()
    await flushPromises()
    await chooseHierarchy(editor)

    expect(editor.countries.value).toEqual(['CHINA', 'HONG KONG SAR, CHINA'])

    editor.selectedCountries.value = ['CHINA', 'HONG KONG SAR, CHINA']
    await flushPromises()
    editor.applyKpiSelection([
      { carrier: china.carrier, site: china.site, customerCountry: china.customerCountry },
      {
        carrier: hongKong.carrier,
        site: hongKong.site,
        customerCountry: hongKong.customerCountry,
      },
    ])
    await flushPromises()

    expect(editor.selectedKpiRows.value.map((row) => row.customerCountry)).toEqual([
      'CHINA',
      'HONG KONG SAR, CHINA',
    ])
    expect(editor.selectedKpiRows.value.every((row) => row.missing === false)).toBe(true)

    editor.selectedCountries.value = ['HONG KONG SAR, CHINA']
    await flushPromises()

    expect(editor.selectedKpiRows.value.map((row) => ({ ...row, deliveryHc: row.deliveryHc }))).toEqual([
      {
        carrier: 'CMA CGM',
        site: 'CNCKG',
        customerCountry: 'HONG KONG SAR, CHINA',
        missing: false,
        deliveryHc: 1.5,
      },
    ])
    expect(editor.values.sharedKpiSelections).toEqual([
      { carrier: 'CMA CGM', site: 'CNCKG', customerCountry: 'HONG KONG SAR, CHINA' },
    ])
    expect(candidateCalls.at(-1)).toEqual(['HONG KONG SAR, CHINA'])

    editor.selectedCountries.value = []
    await flushPromises()
    expect(editor.selectedKpiRows.value).toEqual([])
    expect(editor.values.sharedKpiSelections).toEqual([])

    editor.selectedCountries.value = ['HONG KONG SAR, CHINA']
    await flushPromises()
    editor.applyKpiSelection([
      {
        carrier: hongKong.carrier,
        site: hongKong.site,
        customerCountry: hongKong.customerCountry,
      },
    ])
    await flushPromises()
    await editor.save()
    await flushPromises()

    expect(createdBody?.sharedKpiSelections).toEqual([
      { carrier: 'CMA CGM', site: 'CNCKG', customerCountry: 'HONG KONG SAR, CHINA' },
    ])
    expect(editor.selectedKpiRows.value.map((row) => row.customerCountry)).toEqual(
      createdBody?.sharedKpiSelections?.map((row) => row.customerCountry),
    )
    wrapper.unmount()
  })
})
