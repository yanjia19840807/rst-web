import { ApiError, apiHeaders, apiRequest, withErrorId } from '@/api/client'
import { downloadExcel } from '@/api/download'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || ''

import type {
  TimesheetSnapshotKpi,
  TimesheetSnapshotKpisQuery,
  TimesheetSnapshotOccupanciesQuery,
  TimesheetSnapshotOccupancy,
  TimesheetSnapshotPage,
  TimesheetSnapshotPeopleQuery,
  TimesheetSnapshotPerson,
  TimesheetSnapshotPosition,
  TimesheetSnapshotPositionsQuery,
  TimesheetSnapshotScope,
  TimesheetSnapshotScopesQuery,
  SharePointSyncStatus,
  TimesheetSyncAlertConfig,
  TimesheetSyncOverview,
  TimesheetSyncOverviewQuery,
  TimesheetSyncRunDetail,
  TimesheetSyncRunHeader,
  TimesheetSyncRunIssuesQuery,
} from './types'

const base = '/api/v1/timesheet/sync'

export const timesheetSyncApi = {
  overview: (query: TimesheetSyncOverviewQuery) => {
    const params = new URLSearchParams()
    if (query.kind) params.set('kind', query.kind)
    if (query.status) params.set('status', query.status)
    if (query.center) params.set('center', query.center)
    if (query.sourceType) params.set('sourceType', query.sourceType)
    if (query.dateFrom) params.set('dateFrom', query.dateFrom)
    if (query.dateTo) params.set('dateTo', query.dateTo)
    if (query.sort) params.set('sort', query.sort)
    if (query.direction) params.set('direction', query.direction)
    params.set('page', String(query.page))
    params.set('pageSize', String(query.pageSize))
    return apiRequest<TimesheetSyncOverview>(`${base}?${params.toString()}`)
  },
  download: (id: string, fallbackName: string) => downloadExcel(`${base}/${id}/file`, fallbackName),
  run: (query: TimesheetSyncRunIssuesQuery) => {
    const params = new URLSearchParams()
    params.set('page', String(query.page))
    params.set('pageSize', String(query.pageSize))
    if (query.q) params.set('q', query.q)
    if (query.code) params.set('code', query.code)
    return apiRequest<TimesheetSyncRunDetail>(`${base}/${query.id}?${params.toString()}`)
  },
  alert: () => apiRequest<TimesheetSyncAlertConfig>(`${base}/alert`),
  saveAlert: (config: TimesheetSyncAlertConfig) =>
    apiRequest<TimesheetSyncAlertConfig>(`${base}/alert`, {
      method: 'PUT',
      body: JSON.stringify(config),
    }),
  sharePointStatus: () => apiRequest<SharePointSyncStatus>(`${base}/sharepoint`),
  startSharePoint: (selection: { kinds: string[]; centers: string[] }) =>
    apiRequest<SharePointSyncStatus>(`${base}/sharepoint`, {
      method: 'POST',
      body: JSON.stringify(selection),
    }),
  upload: async (file: File) => {
    const form = new FormData()
    form.append('file', file)
    const response = await fetch(`${API_BASE_URL}${base}`, {
      method: 'POST',
      credentials: 'include',
      headers: apiHeaders(undefined, { json: false }),
      body: form,
    })
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { detail?: string } | null
      const message = withErrorId(body?.detail || 'Timesheet upload failed.', response, body)
      throw new ApiError(message, response.status)
    }
    return response.json() as Promise<TimesheetSyncRunHeader>
  },
  people: (query: TimesheetSnapshotPeopleQuery) =>
    apiRequest<TimesheetSnapshotPage<TimesheetSnapshotPerson>>(
      `${base}/tables/people?${snapshotParams(query)}`,
    ),
  positions: (query: TimesheetSnapshotPositionsQuery) =>
    apiRequest<TimesheetSnapshotPage<TimesheetSnapshotPosition>>(
      `${base}/tables/positions?${snapshotParams(query)}`,
    ),
  occupancies: (query: TimesheetSnapshotOccupanciesQuery) =>
    apiRequest<TimesheetSnapshotPage<TimesheetSnapshotOccupancy>>(
      `${base}/tables/occupancies?${snapshotParams(query)}`,
    ),
  scopes: (query: TimesheetSnapshotScopesQuery) =>
    apiRequest<TimesheetSnapshotPage<TimesheetSnapshotScope>>(
      `${base}/tables/scopes?${snapshotParams(query)}`,
    ),
  kpis: (query: TimesheetSnapshotKpisQuery) =>
    apiRequest<TimesheetSnapshotPage<TimesheetSnapshotKpi>>(
      `${base}/tables/kpis?${snapshotParams(query)}`,
    ),
}

function snapshotParams(query: Record<string, string | number | undefined>) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value == null || value === '') continue
    params.set(key, String(value))
  }
  return params.toString()
}
