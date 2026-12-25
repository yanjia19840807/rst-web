import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'

import SharePointSyncDialog from '@/components/SharePointSyncDialog.vue'

const options = [
  { id: 'MYHR', label: 'MyHR' },
  { id: 'SHARED_KPI', label: 'SKPI' },
]
const centers = [
  { id: 'GBS INDIA', label: 'GBS INDIA' },
  { id: 'GBS CHINA', label: 'GBS CHINA (pending)' },
]

let wrapper: VueWrapper | undefined

async function openDialog(props: Record<string, unknown>) {
  wrapper = mount(SharePointSyncDialog, {
    attachTo: document.body,
    props: { open: false, options, centers, ...props },
  })
  await wrapper.setProps({ open: true })
  await flushPromises()
  return wrapper
}

function checkboxLabels() {
  return [...document.body.querySelectorAll('input[type="checkbox"]')].map((input) =>
    input.closest('label')?.textContent?.trim(),
  )
}

function syncButton() {
  return [...document.body.querySelectorAll('button')].find(
    (button) => button.textContent?.trim() === 'Sync',
  )
}

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

describe('SharePointSyncDialog', () => {
  it('lists fixed centers without checkboxes and syncs all of them', async () => {
    const dialog = await openDialog({
      fixedCenters: true,
      notice: 'GBS CHINA will switch.',
    })

    expect(checkboxLabels()).toEqual(['MyHR', 'SKPI'])
    expect(document.body.textContent).toContain('GBS CHINA (pending)')
    expect(document.body.textContent).toContain('GBS CHINA will switch.')

    syncButton()?.click()
    await flushPromises()
    expect(dialog.emitted('confirm')).toEqual([
      [{ kinds: ['MYHR', 'SHARED_KPI'], centers: ['GBS INDIA', 'GBS CHINA'] }],
    ])
  })

  it('cannot sync when there is no fixed center', async () => {
    await openDialog({ fixedCenters: true, centers: [] })

    expect(syncButton()?.disabled).toBe(true)
  })

  it('keeps center checkboxes by default', async () => {
    const dialog = await openDialog({ defaultCenterIds: ['GBS INDIA'] })

    expect(checkboxLabels()).toEqual(['MyHR', 'SKPI', 'GBS INDIA', 'GBS CHINA (pending)'])

    syncButton()?.click()
    await flushPromises()
    expect(dialog.emitted('confirm')).toEqual([
      [{ kinds: ['MYHR', 'SHARED_KPI'], centers: ['GBS INDIA'] }],
    ])
  })
})
