import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'

import { databaseOverviewKey } from '../queries'
import type { DatabaseOverview, RestoreRun } from '../types'
import { useReloadAfterRestore } from '../useReloadAfterRestore'

const api = vi.hoisted(() => ({
  overview: vi.fn<() => Promise<DatabaseOverview>>(),
  reload: vi.fn<() => void>(),
}))
vi.mock('../api', () => ({ databaseApi: api }))
vi.mock('../reload', () => ({ reloadPage: api.reload }))

const running: RestoreRun = {
  id: 'r1',
  action: 'RESTORE',
  state: 'RUNNING',
  step: 'LOAD',
  tablesDone: 40,
  tablesTotal: 66,
  actorCcgid: 'S1',
  startedAt: '2026-12-25T08:00:00Z',
}
const completed: RestoreRun = { ...running, state: 'COMPLETED', step: 'SWITCH' }

const Host = defineComponent({
  setup() {
    useReloadAfterRestore()
    return () => h('div')
  },
})

async function render(latest: RestoreRun) {
  api.overview.mockResolvedValue({
    environment: 'UAT',
    version: '138',
    restoreEnabled: true,
    latest,
  })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  mount(Host, { global: { plugins: [[VueQueryPlugin, { queryClient }]] } })
  await flushPromises()
  return queryClient
}

describe('useReloadAfterRestore', () => {
  beforeEach(() => vi.resetAllMocks())

  it('reloads when a running restore completes', async () => {
    const queryClient = await render(running)
    queryClient.setQueryData<DatabaseOverview>(
      databaseOverviewKey,
      (current) => current && { ...current, latest: completed },
    )
    await flushPromises()

    expect(api.reload).toHaveBeenCalledOnce()
  })

  it('does not reload for a restore that had already completed', async () => {
    await render(completed)

    expect(api.reload).not.toHaveBeenCalled()
  })
})
