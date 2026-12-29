import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import SystemOverview from '../components/SystemOverview.vue'
import type { Connection, Connections, MailState, SystemOverview as Overview } from '../types'

const api = vi.hoisted(() => ({
  connections: vi.fn<(refresh?: boolean) => Promise<Connections>>(),
  checkConnection: vi.fn<(id: string) => Promise<Connection>>(),
  sendTestMail: vi.fn<() => Promise<MailState>>(),
  overview: vi.fn<(zone: string) => Promise<Overview>>(),
}))
vi.mock('../api', () => ({ systemApi: api }))

const connections: Connections = {
  items: [
    {
      id: 'database',
      name: 'Database',
      status: 'AVAILABLE',
      checkedAt: '2026-12-29T08:00:00Z',
      latencyMs: 4,
    },
    {
      id: 'forecast',
      name: 'Forecast service',
      status: 'UNAVAILABLE',
      checkedAt: '2026-12-29T08:00:00Z',
      message: 'The service did not answer.',
    },
  ],
  mail: { status: 'NOT_TESTED' },
  testRecipient: { address: 'admin@cma-cgm.com', redirected: false },
}

async function render(mail: MailState = connections.mail) {
  api.connections.mockResolvedValue({ ...connections, mail })
  api.overview.mockResolvedValue({
    appVersion: '0.0.1',
    builtAt: '2026-12-29T07:00:00Z',
    databaseVersion: '140',
    operations: [{ date: '2026-12-29', count: 3 }],
  })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = mount(SystemOverview, {
    global: {
      plugins: [[VueQueryPlugin, { queryClient }]],
      stubs: { OperationsChart: true },
    },
  })
  await flushPromises()
  return wrapper
}

type Wrapper = Awaited<ReturnType<typeof render>>

/** The dialog is teleported to the body, so it is not inside the wrapper. */
async function type(input: HTMLInputElement, value: string) {
  input.value = value
  input.dispatchEvent(new Event('input'))
  await flushPromises()
  input.form!.dispatchEvent(new Event('submit', { cancelable: true }))
  await flushPromises()
}

function button(wrapper: Wrapper, text: string) {
  return wrapper.findAll('button').find((item) => item.text() === text)!
}

describe('SystemOverview', () => {
  beforeEach(() => vi.resetAllMocks())

  it('shows each connection and the versions', async () => {
    const wrapper = await render()

    expect(wrapper.get('[data-connection="database"]').text()).toContain('Available')
    expect(wrapper.get('[data-connection="database"]').text()).toContain('4 ms')
    expect(wrapper.get('[data-connection="forecast"]').text()).toContain('Unavailable')
    expect(wrapper.get('[data-connection="forecast"]').text()).toContain(
      'The service did not answer.',
    )
    expect(wrapper.get('[data-connection="email"]').text()).toContain('Not tested')
    expect(wrapper.text()).toContain('0.0.1')
    expect(wrapper.text()).toContain('V140')
    expect(wrapper.text().indexOf('Application version')).toBeLessThan(
      wrapper.text().indexOf('Connections'),
    )
  })

  it('checks one connection and leaves the others', async () => {
    api.checkConnection.mockResolvedValue({
      ...connections.items[1]!,
      status: 'AVAILABLE',
      message: null,
    })
    const wrapper = await render()
    await wrapper.get('[aria-label="Check Forecast service"]').trigger('click')
    await flushPromises()

    expect(api.checkConnection).toHaveBeenCalledWith('forecast', expect.anything())
    expect(wrapper.get('[data-connection="forecast"]').text()).toContain('Available')
    expect(wrapper.get('[data-connection="forecast"]').text()).not.toContain('Unavailable')
    expect(api.connections).toHaveBeenCalledOnce()
  })

  it('checks again without the cached answers', async () => {
    const wrapper = await render()
    await button(wrapper, 'Check again').trigger('click')
    await flushPromises()

    expect(api.connections).toHaveBeenLastCalledWith(true)
  })

  it('asks for the address before sending, offering the own one', async () => {
    api.sendTestMail.mockResolvedValue({
      status: 'ACCEPTED',
      testedAt: '2026-12-29T08:05:00Z',
      recipient: 'someone@example.com',
    })
    const wrapper = await render()
    await button(wrapper, 'Send test email').trigger('click')
    await flushPromises()

    expect(api.sendTestMail).not.toHaveBeenCalled()
    const input = document.body.querySelector<HTMLInputElement>('#test-mail-recipient')!
    expect(input.value).toBe('admin@cma-cgm.com')

    await type(input, 'not an address')
    expect(document.body.textContent).toContain('Enter one email address.')
    expect(api.sendTestMail).not.toHaveBeenCalled()

    await type(input, 'someone@example.com')
    expect(api.sendTestMail).toHaveBeenCalledWith('someone@example.com', expect.anything())
    expect(wrapper.get('[data-connection="email"]').text()).toContain(
      'Sent to someone@example.com.',
    )
    expect(document.body.querySelector('#test-mail-recipient')).toBeNull()
  })

  it('cannot send a test email where mail is not used', async () => {
    const wrapper = await render({ status: 'NOT_USED' })

    expect(button(wrapper, 'Send test email').attributes('disabled')).toBeDefined()
  })
})
