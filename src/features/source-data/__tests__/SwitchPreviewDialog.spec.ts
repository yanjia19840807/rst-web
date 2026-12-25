import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { sourceDataApi } from '../api'
import SwitchPreviewDialog from '../components/SwitchPreviewDialog.vue'
import type { SwitchPreview } from '../types'

const preview: SwitchPreview = {
  center: 'GBS INDIA',
  mode: 'MYHR_SKPI',
  pendingMode: 'TIMESHEET',
  token: 'daily.monthly',
  currentFiles: [{ kind: 'MYHR', syncDate: '2026-11-27', period: null }],
  pendingFiles: [{ kind: 'DAILY', syncDate: '2026-12-14', period: null }],
  newPeople: 1,
  sections: [
    {
      key: 'toolkits',
      title: 'Toolkits',
      note: 'Toolkit note',
      columns: ['Toolkit'],
      rows: [['EQM Mumbai']],
      total: 12,
      attention: 11,
    },
    {
      key: 'lostAccess',
      title: 'People who lose access',
      note: 'People note',
      columns: ['Name'],
      rows: [['CHAVAN Sukhada']],
      total: 1,
      attention: 1,
    },
  ],
}

function button(label: string, last = false) {
  const found = [...document.body.querySelectorAll('button')].filter((item) =>
    item.textContent?.trim().startsWith(label),
  )
  return found[last ? found.length - 1 : 0]!
}

async function open() {
  const wrapper = mount(SwitchPreviewDialog, {
    attachTo: document.body,
    props: { open: true, center: 'GBS INDIA' },
    global: { plugins: [[VueQueryPlugin, { queryClient: new QueryClient() }]] },
  })
  await flushPromises()
  return wrapper
}

describe('SwitchPreviewDialog', () => {
  beforeEach(() => {
    vi.spyOn(sourceDataApi, 'switchPreview').mockResolvedValue(preview)
  })

  afterEach(() => {
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  it('shows the counts first and the rows of the chosen topic', async () => {
    const wrapper = await open()
    expect(document.body.textContent).toContain('MyHR 2026-11-27')
    expect(document.body.textContent).toContain('11 need attention')
    expect(document.body.textContent).toContain('EQM Mumbai')
    expect(document.body.textContent).toContain('Showing the first 1 of 12')

    button('People who lose access').click()
    await flushPromises()
    expect(document.body.textContent).toContain('CHAVAN Sukhada')
    expect(document.body.textContent).not.toContain('EQM Mumbai')
    wrapper.unmount()
  })

  it('switches only after confirmation, with the token of the shown preview', async () => {
    const confirm = vi.spyOn(sourceDataApi, 'confirmSwitch').mockResolvedValue({
      center: 'GBS INDIA',
      mode: 'TIMESHEET',
      pendingMode: null,
      pendingOrgReady: false,
      pendingKpiReady: false,
    })
    const wrapper = await open()
    button('Switch').click()
    await flushPromises()
    expect(confirm).not.toHaveBeenCalled()
    expect(document.body.textContent).toContain('12 items need attention after the switch.')

    button('Switch', true).click()
    await flushPromises()
    expect(confirm).toHaveBeenCalledWith('GBS INDIA', 'daily.monthly')
    wrapper.unmount()
  })

  it('cannot switch when the preview fails', async () => {
    vi.spyOn(sourceDataApi, 'switchPreview').mockRejectedValue(new Error('Not ready.'))
    const wrapper = await open()
    expect(document.body.textContent).toContain('Not ready.')
    expect(button('Switch').disabled).toBe(true)
    wrapper.unmount()
  })
})
