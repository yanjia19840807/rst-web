import { defineComponent, ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import ExportToolkitDialog from '../ExportToolkitDialog.vue'

const Host = defineComponent({
  components: { ExportToolkitDialog },
  setup() {
    const open = ref(true)
    const pending = ref(false)
    const confirmed = ref<string[] | null>(null)
    function onConfirm(sections: string[]) {
      confirmed.value = sections
    }
    return { open, pending, confirmed, onConfirm }
  },
  template: `
    <ExportToolkitDialog
      v-model:open="open"
      toolkit-name="FILING & ECC"
      :pending="pending"
      @confirm="onConfirm"
    />
  `,
})

function dialog() {
  return document.body.querySelector('[role="dialog"]')
}

function checkbox(label: string) {
  const labels = [...document.body.querySelectorAll('label')]
  const match = labels.find((item) => item.textContent?.replace(/\s+/g, ' ').trim().startsWith(label))
  return match?.querySelector('input[type="checkbox"]') as HTMLInputElement | undefined
}

describe('ExportToolkitDialog', () => {
  it('defaults to all sections and keeps Toolkit Info required', async () => {
    const wrapper = mount(Host, { attachTo: document.body })
    await flushPromises()

    expect(dialog()?.textContent).toContain('FILING & ECC')
    expect(checkbox('Select all')?.checked).toBe(true)
    expect(checkbox('Toolkit Info')?.checked).toBe(true)
    expect(checkbox('Toolkit Info')?.disabled).toBe(false)
    expect(checkbox('Toolkit Info')?.getAttribute('aria-disabled')).toBe('true')
    expect(dialog()?.textContent).toContain('Required')

    checkbox('Toolkit Info')!.click()
    await flushPromises()
    expect(checkbox('Toolkit Info')?.checked).toBe(true)
    expect(checkbox('Volume Input')?.checked).toBe(true)
    expect(checkbox('Monthly')?.checked).toBe(true)

    checkbox('Subtasks')!.checked = false
    checkbox('Subtasks')!.dispatchEvent(new Event('change'))
    await flushPromises()

    expect(checkbox('Toolkit Info')?.checked).toBe(true)
    expect(checkbox('Select all')?.indeterminate).toBe(true)
    expect(dialog()?.textContent).toContain('9 of 10')

    wrapper.unmount()
  })

  it('splits Volume Input and keeps Export available with only Toolkit Info', async () => {
    const wrapper = mount(Host, { attachTo: document.body })
    await flushPromises()

    checkbox('Daily')!.checked = false
    checkbox('Daily')!.dispatchEvent(new Event('change'))
    await flushPromises()
    expect(checkbox('Volume Input')?.indeterminate).toBe(true)
    expect(checkbox('Monthly')?.checked).toBe(true)
    expect(checkbox('Per-slot')?.checked).toBe(true)

    checkbox('Select all')!.checked = false
    checkbox('Select all')!.dispatchEvent(new Event('change'))
    await flushPromises()

    expect(checkbox('Toolkit Info')?.checked).toBe(true)
    expect(dialog()?.textContent).toContain('1 of 10')
    const exportButton = [...document.body.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Export'),
    )
    expect(exportButton?.disabled).toBe(false)

    wrapper.unmount()
  })
})
