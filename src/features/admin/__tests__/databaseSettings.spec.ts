import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiError } from '@/api/client'

import DatabaseSettings from '../components/DatabaseSettings.vue'
import { databaseOverviewKey } from '../queries'
import type { BackupContent, BackupInspection, DatabaseOverview, RestoreRun } from '../types'

const api = vi.hoisted(() => ({
  overview: vi.fn<() => Promise<DatabaseOverview>>(),
  inspect: vi.fn<(file: File) => Promise<BackupInspection>>(),
  restore: vi.fn<(file: File, confirm: string) => Promise<RestoreRun>>(),
  undo: vi.fn<(confirm: string) => Promise<RestoreRun>>(),
  download: vi.fn<(content: BackupContent) => Promise<void>>(),
  reload: vi.fn<() => void>(),
}))
vi.mock('../api', () => ({
  databaseApi: api,
  downloadDatabaseBackup: api.download,
}))
vi.mock('../reload', () => ({ reloadPage: api.reload }))

const run: RestoreRun = {
  id: 'r1',
  action: 'RESTORE',
  state: 'RUNNING',
  step: 'LOAD',
  tablesDone: 40,
  tablesTotal: 66,
  actorCcgid: 'S1',
  actorName: 'Admin One',
  startedAt: '2026-12-25T08:00:00Z',
}
const completed: RestoreRun = {
  ...run,
  state: 'COMPLETED',
  step: 'SWITCH',
  finishedAt: '2026-12-25T08:01:00Z',
}
const inspection: BackupInspection = {
  environment: 'PROD',
  createdAt: '2026-12-24T10:00:00Z',
  kind: 'SCHEMA_DATA',
  version: '135',
  currentVersion: '138',
  otherEnvironment: true,
  counts: [{ label: 'Toolkits', current: 78, backup: 1092 }],
}

async function render(overview: Partial<DatabaseOverview> = {}) {
  api.overview.mockResolvedValue({
    environment: 'UAT',
    version: '138',
    restoreEnabled: true,
    ...overview,
  })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = mount(DatabaseSettings, {
    global: {
      plugins: [[VueQueryPlugin, { queryClient }]],
      stubs: {
        ConfirmDialog: {
          name: 'ConfirmDialog',
          props: ['open', 'title'],
          emits: ['confirm', 'update:open'],
          template: '<div v-if="open" role="alertdialog">{{ title }}<slot /></div>',
        },
      },
    },
  })
  await flushPromises()
  return { wrapper, queryClient }
}

type Wrapper = Awaited<ReturnType<typeof render>>['wrapper']

function button(wrapper: Wrapper, text: string) {
  return wrapper.findAll('button').find((item) => item.text() === text)
}

async function choose(wrapper: Wrapper) {
  const input = wrapper.get('input[type="file"]')
  Object.defineProperty(input.element, 'files', {
    configurable: true,
    value: [new File(['x'], 'prod.sql.gz')],
  })
  await input.trigger('change')
  await flushPromises()
}

async function confirmWith(wrapper: Wrapper, text: string) {
  await wrapper.get('#database-confirm').setValue(text)
  wrapper.findComponent({ name: 'ConfirmDialog' }).vm.$emit('confirm', '')
  await flushPromises()
}

describe('DatabaseSettings', () => {
  beforeEach(() => vi.resetAllMocks())

  it('downloads the chosen content', async () => {
    const { wrapper } = await render()
    await wrapper.get('input[value="SCHEMA_DATA"]').setValue()
    await button(wrapper, 'Download backup')!.trigger('click')

    expect(api.download).toHaveBeenCalledWith('SCHEMA_DATA')
    expect(wrapper.text()).toContain('Database version V138')
  })

  it('offers only backup where restore is turned off', async () => {
    const { wrapper } = await render({ environment: 'PROD', restoreEnabled: false })

    expect(wrapper.text()).toContain('Backup')
    expect(button(wrapper, 'Choose file')).toBeUndefined()
  })

  it('restores only after the environment name is typed', async () => {
    api.inspect.mockResolvedValue(inspection)
    api.restore.mockResolvedValue(run)
    const { wrapper } = await render()
    await choose(wrapper)

    expect(wrapper.text()).toContain('This backup is from PROD, not UAT')
    expect(wrapper.text()).toContain('V135, upgrades to V138')
    expect(wrapper.text()).toContain('1,092')

    await button(wrapper, 'Restore database')!.trigger('click')
    await confirmWith(wrapper, 'PROD')
    expect(wrapper.text()).toContain('Type UAT to continue.')
    expect(api.restore).not.toHaveBeenCalled()

    await confirmWith(wrapper, 'UAT')
    expect(api.restore).toHaveBeenCalledWith(expect.any(File), 'UAT')
    expect(wrapper.text()).toContain('Restore in progress')
    expect(wrapper.text()).toContain('Table 41 of 66')
    expect(button(wrapper, 'Download backup')).toBeUndefined()
  })

  it('explains why a file cannot be restored', async () => {
    api.inspect.mockResolvedValue({ ...inspection, problem: 'Use a Schema + data backup instead.' })
    const { wrapper } = await render()
    await choose(wrapper)

    expect(wrapper.text()).toContain('This backup cannot be restored')
    expect(wrapper.text()).toContain('Use a Schema + data backup instead.')
    expect(button(wrapper, 'Restore database')).toBeUndefined()
  })

  it('names the web server limit when a proxy refuses the upload', async () => {
    api.inspect.mockRejectedValue(new ApiError('The request could not be completed.', 413))
    const { wrapper } = await render()
    await choose(wrapper)

    expect(wrapper.text()).toContain('The file could not be checked')
    expect(wrapper.text()).toContain('larger than the upload limit of the web server')
  })

  it('reloads when a running restore completes, not when it was already complete', async () => {
    const { queryClient } = await render({ latest: run })
    queryClient.setQueryData<DatabaseOverview>(
      databaseOverviewKey,
      (current) => current && { ...current, latest: completed },
    )
    await flushPromises()
    expect(api.reload).toHaveBeenCalledOnce()

    api.reload.mockClear()
    await render({ latest: completed })
    expect(api.reload).not.toHaveBeenCalled()
  })

  it('undoes a restore after confirmation', async () => {
    const { wrapper } = await render({ latest: completed, undoable: completed })
    expect(wrapper.text()).toContain('by Admin One')

    await button(wrapper, 'Undo restore')!.trigger('click')
    expect(wrapper.text()).toContain('since the restore will be lost')
    await confirmWith(wrapper, 'UAT')

    expect(api.undo).toHaveBeenCalledWith('UAT')
    expect(api.reload).toHaveBeenCalledOnce()
  })

  it('shows why the last restore failed', async () => {
    const { wrapper } = await render({
      latest: { ...run, state: 'FAILED', error: 'Current data is unchanged.' },
    })

    expect(wrapper.text()).toContain('The last restore failed')
    expect(wrapper.text()).toContain('Current data is unchanged.')
  })
})
