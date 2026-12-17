import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'

import { toast } from 'vue-sonner'

import { useSessionStore } from '@/auth/session'

import SignInPage from '../SignInPage.vue'

vi.mock('vue-sonner', () => ({
  toast: { error: vi.fn() },
}))

function mountPage(setup?: (session: ReturnType<typeof useSessionStore>) => void) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const session = useSessionStore()
  setup?.(session)
  const wrapper = mount(SignInPage, { global: { plugins: [pinia] } })
  return wrapper
}

async function mountReady(setup?: (session: ReturnType<typeof useSessionStore>) => void) {
  const wrapper = mountPage(setup)
  await flushPromises()
  return wrapper
}

describe('SignInPage', () => {
  it('shows the callback error without the application shell', async () => {
    const wrapper = await mountReady((session) => {
      session.acknowledgeSignedOut()
      session.error = 'SSO role is missing.'
    })

    expect(toast.error).toHaveBeenCalledWith('SSO role is missing.')
    expect(wrapper.text()).toContain('Signed out')
    expect(wrapper.text()).not.toContain('Sign-in failed')
    expect(wrapper.text()).not.toContain('SSO role is missing.')
    expect(wrapper.text()).toContain('Sign in')
    expect(wrapper.text()).toContain('Sign out')
    expect(wrapper.find('nav').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('Home')
  })

  it('shows a signed-out message when there is no error', async () => {
    const wrapper = await mountReady((session) => {
      session.acknowledgeSignedOut()
    })

    expect(wrapper.text()).toContain('Signed out')
    expect(wrapper.text()).not.toContain('Sign-in failed')
    expect(wrapper.text()).not.toContain('Sign out')
  })
})
