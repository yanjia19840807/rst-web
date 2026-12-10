import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'

import { apiRequest } from '@/api/client'

import type {
  PageResult,
  SessionFilters,
  TeamAgentOption,
  Toolkit,
  TmsListMode,
  TmsSession,
  TmsSummary,
} from '../types'

export const tmsQueryKeys = {
  all: ['tms'] as const,
  toolkits: () => [...tmsQueryKeys.all, 'toolkits'] as const,
  managedToolkits: () => [...tmsQueryKeys.all, 'managed-toolkits'] as const,
  teamAgents: () => [...tmsQueryKeys.all, 'team-agents'] as const,
  summary: () => [...tmsQueryKeys.all, 'summary'] as const,
  current: () => [...tmsQueryKeys.all, 'current'] as const,
  sessionPrefix: () => [...tmsQueryKeys.all, 'session'] as const,
  session: (mode: TmsListMode, id: string) =>
    [...tmsQueryKeys.all, 'session', mode, id] as const,
  sessionsPrefix: () => [...tmsQueryKeys.all, 'sessions'] as const,
  sessions: (mode: TmsListMode, filters: SessionFilters & { status: 'paused' | 'completed' }) =>
    [...tmsQueryKeys.all, 'sessions', mode, filters] as const,
}

export function useToolkitsQuery(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: tmsQueryKeys.toolkits(),
    queryFn: () => apiRequest<Toolkit[]>('/api/v1/toolkits'),
    enabled: computed(() => toValue(enabled)),
  })
}

export function useManagedToolkitsQuery(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: tmsQueryKeys.managedToolkits(),
    queryFn: async () => {
      const view = await apiRequest<{ items: Toolkit[] }>(
        '/api/v1/toolkits/managed?page=1&pageSize=100',
      )
      return view.items
    },
    enabled: computed(() => toValue(enabled)),
  })
}

export function useTeamAgentsQuery(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: tmsQueryKeys.teamAgents(),
    queryFn: () => apiRequest<TeamAgentOption[]>('/api/v1/tms/team/agents'),
    enabled: computed(() => toValue(enabled)),
  })
}

export function useTmsSummaryQuery() {
  return useQuery({
    queryKey: tmsQueryKeys.summary(),
    queryFn: () => apiRequest<TmsSummary>('/api/v1/tms/summary'),
  })
}

export function useCurrentSessionQuery() {
  return useQuery({
    queryKey: tmsQueryKeys.current(),
    queryFn: async () => (await apiRequest<TmsSession | null>('/api/v1/tms/sessions/current')) ?? null,
  })
}

export function useTmsSessionDetailQuery(
  id: MaybeRefOrGetter<string>,
  mode: MaybeRefOrGetter<TmsListMode> = 'agent',
) {
  const sessionId = computed(() => toValue(id))
  const resolvedMode = computed(() => toValue(mode))
  return useQuery({
    queryKey: computed(() => tmsQueryKeys.session(resolvedMode.value, sessionId.value)),
    queryFn: () => {
      const path =
        resolvedMode.value === 'supervisor'
          ? `/api/v1/tms/team/sessions/${sessionId.value}`
          : `/api/v1/tms/sessions/${sessionId.value}`
      return apiRequest<TmsSession>(path)
    },
    enabled: computed(() => Boolean(sessionId.value)),
  })
}

export function useTmsSessionsQuery(
  filters: MaybeRefOrGetter<SessionFilters & { status: 'paused' | 'completed' }>,
  mode: MaybeRefOrGetter<TmsListMode> = 'agent',
  enabled: MaybeRefOrGetter<boolean> = true,
) {
  const resolvedFilters = computed(() => toValue(filters))
  const resolvedMode = computed(() => toValue(mode))
  return useQuery({
    queryKey: computed(() =>
      tmsQueryKeys.sessions(resolvedMode.value, resolvedFilters.value),
    ),
    queryFn: () => {
      const {
        status,
        sessionNo,
        reference,
        query,
        dateFrom,
        dateTo,
        agentCcgid,
        toolkitId,
        center,
        domain,
        pl3Code,
        carrier,
        site,
        customerCountry,
        enabled,
        page,
        pageSize,
        sort,
        direction,
      } = resolvedFilters.value
      const params = new URLSearchParams({
        status,
        page: String(page),
        pageSize: String(pageSize),
      })
      if (sort) params.set('sort', sort)
      if (direction) params.set('direction', direction)
      const sessionNoValue = sessionNo?.trim()
      const referenceValue = reference?.trim()
      const queryValue = query?.trim()
      if (sessionNoValue) params.set('sessionNo', sessionNoValue)
      if (referenceValue) params.set('reference', referenceValue)
      if (queryValue) params.set('query', queryValue)
      if (dateFrom) params.set('dateFrom', dateFrom)
      if (dateTo) params.set('dateTo', dateTo)
      if (agentCcgid) params.set('agentCcgid', agentCcgid)
      if (toolkitId) params.set('toolkitId', toolkitId)
      if (center) params.set('center', center)
      if (domain) params.set('domain', domain)
      if (pl3Code) params.set('pl3Code', pl3Code)
      if (carrier) params.set('carrier', carrier)
      if (site) params.set('site', site)
      if (customerCountry) params.set('customerCountry', customerCountry)
      if (enabled === true) params.set('enabled', 'true')
      if (enabled === false) params.set('enabled', 'false')
      const path =
        resolvedMode.value === 'supervisor'
          ? `/api/v1/tms/team/sessions?${params}`
          : `/api/v1/tms/sessions?${params}`
      return apiRequest<PageResult<TmsSession>>(path)
    },
    enabled: computed(() => toValue(enabled)),
    placeholderData: keepPreviousData,
  })
}
