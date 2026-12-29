import { ApiError, apiHeaders, apiRequest, withErrorId } from '@/api/client'

import type {
  HierarchyOption,
  SharedKpiCandidate,
  SupervisorToolkit,
  ToolkitEditorPayload,
  ToolkitLatestState,
  ToolkitListQuery,
  ToolkitListView,
  ToolkitScopeAgentsQuery,
  ToolkitScopeAgentsView,
} from './types'

export interface SharedKpiResponse {
  syncDate: string
  customerCountries: string[]
  items: SharedKpiCandidate[]
}

const toolkits = '/api/v1/toolkits'

export const toolkitApi = {
  list: (query?: ToolkitListQuery) => {
    const params = new URLSearchParams()
    const name = query?.name?.trim()
    if (name) params.set('name', name)
    if (query?.pl3Name) params.set('pl3Name', query.pl3Name)
    if (query?.pl3Code) params.set('pl3Code', query.pl3Code)
    if (query?.center) params.set('center', query.center)
    if (query?.domain) params.set('domain', query.domain)
    if (query?.carrier) params.set('carrier', query.carrier)
    if (query?.site) params.set('site', query.site)
    if (query?.customerCountry) params.set('customerCountry', query.customerCountry)
    if (query?.enabled === true) params.set('enabled', 'true')
    if (query?.enabled === false) params.set('enabled', 'false')
    if (query?.sort) params.set('sort', query.sort)
    if (query?.direction) params.set('direction', query.direction)
    params.set('page', String(query?.page ?? 1))
    params.set('pageSize', String(query?.pageSize ?? 10))
    return apiRequest<ToolkitListView>(`${toolkits}/managed?${params.toString()}`)
  },
  get: (id: string) => apiRequest<SupervisorToolkit>(`${toolkits}/${id}`),
  latestState: (id: string) => apiRequest<ToolkitLatestState>(`${toolkits}/${id}/latest-state`),
  hierarchy: () => apiRequest<HierarchyOption[]>('/api/v1/timesheet/toolkit-hierarchy'),
  scopeAgents: (query: ToolkitScopeAgentsQuery) => {
    const params = new URLSearchParams({
      center: query.center,
      supervisorPositionId: query.supervisorPositionId,
      pl3Code: query.pl3Code,
    })
    const text = query.query?.trim()
    if (text) params.set('query', text)
    if (query.sort) params.set('sort', query.sort)
    if (query.direction) params.set('direction', query.direction)
    params.set('page', String(query.page ?? 1))
    params.set('pageSize', String(query.pageSize ?? 10))
    return apiRequest<ToolkitScopeAgentsView>(`${toolkits}/scope-agents?${params.toString()}`)
  },
  candidates: (pl3Code: string, supervisorPositionId: string, countries: string[]) => {
    const params = new URLSearchParams({ pl3Code, supervisorPositionId })
    countries.forEach((country) => params.append('customerCountry', country))
    return apiRequest<SharedKpiResponse>(
      `/api/v1/timesheet/shared-kpi-candidates?${params.toString()}`,
    )
  },
  create: (input: ToolkitEditorPayload) =>
    apiRequest<SupervisorToolkit>(toolkits, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  update: (id: string, input: ToolkitEditorPayload) =>
    apiRequest<SupervisorToolkit>(`${toolkits}/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
  addSubtask: (id: string, input: { name: string; description?: string; displayOrder?: number }) =>
    apiRequest<SupervisorToolkit>(`${toolkits}/${id}/subtasks`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  updateSubtask: (
    id: string,
    subtaskId: string,
    input: { name: string; description?: string; displayOrder?: number },
  ) =>
    apiRequest<SupervisorToolkit>(`${toolkits}/${id}/subtasks/${subtaskId}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
  setEnabled: (id: string, enabled: boolean) =>
    apiRequest<SupervisorToolkit>(`${toolkits}/${id}/${enabled ? 'enable' : 'disable'}`, {
      method: 'POST',
    }),
  setSubtaskEnabled: (id: string, subtaskId: string, enabled: boolean) =>
    apiRequest<SupervisorToolkit>(
      `${toolkits}/${id}/subtasks/${subtaskId}/${enabled ? 'enable' : 'disable'}`,
      { method: 'POST' },
    ),
  exportWorkbook: async (id: string, sections?: string[]) => {
    const params = new URLSearchParams()
    sections?.forEach((section) => params.append('sections', section))
    const query = params.toString()
    const response = await fetch(
      `${import.meta.env.VITE_API_BASE_URL || ''}${toolkits}/${id}/export${query ? `?${query}` : ''}`,
      {
        headers: apiHeaders(undefined, { json: false }),
      },
    )
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { detail?: string } | null
      const message = withErrorId(body?.detail || 'Export failed.', response, body)
      throw new ApiError(message, response.status)
    }
    const blob = await response.blob()
    const disposition = response.headers.get('Content-Disposition') || ''
    const match = /filename="?([^"]+)"?/.exec(disposition)
    return { blob, filename: match?.[1] || 'toolkit-export.xlsx' }
  },
}
