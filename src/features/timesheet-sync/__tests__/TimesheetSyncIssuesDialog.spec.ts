import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { timesheetSyncApi } from '../api'
import TimesheetSyncIssuesDialog from '../components/TimesheetSyncIssuesDialog.vue'
import type { TimesheetSyncIssue, TimesheetSyncRunDetail, TimesheetSyncRunHeader } from '../types'

const run: TimesheetSyncRunHeader = {
  id: 'run-1',
  kind: 'DAILY',
  status: 'FAILED',
  syncDate: '2026-12-14',
  center: 'GBS INDIA',
  attemptNo: 1,
  rowCount: 20,
  sourceType: 'UPLOAD',
  sourceFileName: 'daily.xlsx',
  sourceEtag: null,
  hasSourceFile: false,
  errorCode: null,
  errorMessage: null,
  startedAt: '2026-12-14T00:00:00Z',
  completedAt: '2026-12-14T00:00:01Z',
}

const missing: TimesheetSyncIssue = {
  id: 'issue-1',
  code: 'MISSING_FIELD',
  message: 'Missing emp_ccgid.',
  empCcgid: null,
  positionId: null,
  pl3Code: null,
  sourceRow: 12,
}

const unmapped: TimesheetSyncIssue = {
  id: 'issue-2',
  code: 'UNMAPPED_COUNTRY',
  message: 'Country CN is not mapped.',
  empCcgid: 'S00000001',
  positionId: 'EMP-POS-1',
  pl3Code: 'PL3',
  sourceRow: 40,
}

function detail(
  items: TimesheetSyncIssue[],
  summaries: TimesheetSyncRunDetail['summaries'],
  queryTotal: number,
): TimesheetSyncRunDetail {
  return {
    run,
    issues: {
      items,
      page: 1,
      pageSize: 10,
      total: items.length,
      totalPages: 1,
    },
    summaries,
    queryTotal,
  }
}

const both = detail(
  [missing, unmapped],
  [
    { code: 'MISSING_FIELD', count: 1 },
    { code: 'UNMAPPED_COUNTRY', count: 1 },
  ],
  2,
)

function button(label: string) {
  return [...document.body.querySelectorAll('button')].find((item) =>
    item.textContent?.replace(/\s+/g, ' ').trim().startsWith(label),
  )
}

async function open() {
  const wrapper = mount(TimesheetSyncIssuesDialog, {
    attachTo: document.body,
    props: { open: true, runId: run.id, run },
    global: { plugins: [[VueQueryPlugin, { queryClient: new QueryClient() }]] },
  })
  await flushPromises()
  return wrapper
}

describe('TimesheetSyncIssuesDialog', () => {
  beforeEach(() => {
    vi.spyOn(timesheetSyncApi, 'run').mockResolvedValue(both)
  })

  afterEach(() => {
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  it('shows a filter box and code counts above the table', async () => {
    const wrapper = await open()
    expect(document.body.querySelector('input[aria-label="Filter issues"]')).toBeTruthy()
    expect(document.body.textContent).toContain('All')
    expect(document.body.textContent).toContain('Missing field')
    expect(document.body.textContent).toContain('Unmapped country')
    expect(document.body.textContent).toContain('Missing emp_ccgid.')
    expect(document.body.textContent).toContain('Country CN is not mapped.')
    wrapper.unmount()
  })

  it('filters the table when a code chip is pressed', async () => {
    vi.mocked(timesheetSyncApi.run).mockImplementation(async (query) => {
      if (query.code === 'UNMAPPED_COUNTRY') {
        return detail([unmapped], both.summaries, 2)
      }
      return both
    })
    const wrapper = await open()
    button('Unmapped country')?.click()
    await flushPromises()
    expect(timesheetSyncApi.run).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'run-1', code: 'UNMAPPED_COUNTRY' }),
    )
    expect(document.body.textContent).toContain('Country CN is not mapped.')
    expect(document.body.textContent).not.toContain('Missing emp_ccgid.')
    wrapper.unmount()
  })

  it('sends the typed filter to the run query', async () => {
    const wrapper = await open()
    const input = document.body.querySelector(
      'input[aria-label="Filter issues"]',
    ) as HTMLInputElement
    expect(input).toBeTruthy()
    input.value = 'S00000001'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await vi.waitFor(() => {
      expect(timesheetSyncApi.run).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'run-1', q: 'S00000001' }),
      )
    })
    wrapper.unmount()
  })
})
