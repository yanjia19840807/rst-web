import { defineComponent, ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import ConfirmDialog from '@/components/ConfirmDialog.vue'

const Host = defineComponent({
  components: { ConfirmDialog },
  setup() {
    const open = ref(true)
    const pending = ref(false)
    const cancelled = ref(false)
    function onConfirm() {
      pending.value = true
      open.value = false
    }
    function onCancel() {
      cancelled.value = true
    }
    return { open, pending, cancelled, onConfirm, onCancel }
  },
  template: `
    <ConfirmDialog
      v-model:open="open"
      title="Download Excel Template"
      description="Download a blank production support Excel template?"
      confirm-label="Download"
      confirm-variant="default"
      :pending="pending"
      @confirm="onConfirm"
      @cancel="onCancel"
    />
  `,
})

function dialog() {
  return document.body.querySelector('[role="alertdialog"]')
}

describe('ConfirmDialog', () => {
  it('closes after a successful confirm once pending finishes', async () => {
    const wrapper = mount(Host, { attachTo: document.body })
    await flushPromises()
    expect(dialog()).not.toBeNull()

    const download = [...document.body.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Download'),
    )
    download?.click()
    await flushPromises()

    expect(dialog()).not.toBeNull()
    expect(wrapper.vm.cancelled).toBe(false)

    wrapper.vm.pending = false
    await flushPromises()

    expect(dialog()).toBeNull()
    expect(wrapper.vm.cancelled).toBe(false)
    wrapper.unmount()
  })

  it('stays open when pending ends without a close request', async () => {
    const wrapper = mount(Host, { attachTo: document.body })
    await flushPromises()
    wrapper.vm.pending = true
    await flushPromises()
    wrapper.vm.pending = false
    await flushPromises()
    expect(dialog()).not.toBeNull()
    wrapper.unmount()
  })
})
