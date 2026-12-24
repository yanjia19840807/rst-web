import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'

import { toolkitApi } from '../api'
import type { ToolkitListQuery } from '../types'

export const toolkitQueryKeys = {
  all: ['toolkit'] as const,
  list: (query: ToolkitListQuery = {}) =>
    [
      ...toolkitQueryKeys.all,
      'list',
      query.name ?? '',
      query.pl3Name ?? '',
      query.pl3Code ?? '',
      query.center ?? '',
      query.domain ?? '',
      query.carrier ?? '',
      query.site ?? '',
      query.customerCountry ?? '',
      query.enabled === true ? 'true' : query.enabled === false ? 'false' : '',
      query.page ?? 1,
      query.pageSize ?? 10,
      query.sort ?? '',
      query.direction ?? '',
    ] as const,
  detail: (id: string) => [...toolkitQueryKeys.all, 'detail', id] as const,
  latestState: (id: string) => [...toolkitQueryKeys.all, 'latest-state', id] as const,
  hierarchy: () => [...toolkitQueryKeys.all, 'hierarchy'] as const,
  scopeAgents: (center: string, supervisorPositionId: string, pl3Code: string) =>
    [...toolkitQueryKeys.all, 'scope-agents', center, supervisorPositionId, pl3Code] as const,
  candidates: (
    scope: 'catalog' | 'lines',
    pl3Code: string,
    supervisorPositionId: string,
    countries: string[],
  ) =>
    [
      ...toolkitQueryKeys.all,
      'candidates',
      scope,
      pl3Code,
      supervisorPositionId,
      ...countries,
    ] as const,
}

export function useManagedToolkitsQuery(
  filters: MaybeRefOrGetter<ToolkitListQuery> = {},
) {
  const resolved = computed(() => toValue(filters))
  return useQuery({
    queryKey: computed(() => toolkitQueryKeys.list(resolved.value)),
    queryFn: () => toolkitApi.list(resolved.value),
    placeholderData: keepPreviousData,
  })
}

export function useToolkitQuery(id: MaybeRefOrGetter<string | undefined>) {
  const toolkitId = computed(() => toValue(id))
  return useQuery({
    queryKey: computed(() => toolkitQueryKeys.detail(toolkitId.value ?? '')),
    queryFn: () => toolkitApi.get(toolkitId.value!),
    enabled: computed(() => Boolean(toolkitId.value)),
  })
}

export function useToolkitLatestStateQuery(id: MaybeRefOrGetter<string | undefined>) {
  const toolkitId = computed(() => toValue(id))
  return useQuery({
    queryKey: computed(() => toolkitQueryKeys.latestState(toolkitId.value ?? '')),
    queryFn: () => toolkitApi.latestState(toolkitId.value!),
    enabled: computed(() => Boolean(toolkitId.value)),
  })
}

export function useToolkitHierarchyQuery() {
  return useQuery({
    queryKey: toolkitQueryKeys.hierarchy(),
    queryFn: toolkitApi.hierarchy,
  })
}

export function useToolkitScopeAgentsQuery(
  center: MaybeRefOrGetter<string>,
  supervisorPositionId: MaybeRefOrGetter<string>,
  pl3Code: MaybeRefOrGetter<string>,
) {
  const resolvedCenter = computed(() => toValue(center))
  const resolvedPosition = computed(() => toValue(supervisorPositionId))
  const resolvedPl3 = computed(() => toValue(pl3Code))
  return useQuery({
    queryKey: computed(() =>
      toolkitQueryKeys.scopeAgents(resolvedCenter.value, resolvedPosition.value, resolvedPl3.value),
    ),
    queryFn: () =>
      toolkitApi.scopeAgents(resolvedCenter.value, resolvedPosition.value, resolvedPl3.value),
    enabled: computed(
      () => Boolean(resolvedCenter.value && resolvedPosition.value && resolvedPl3.value),
    ),
  })
}

export function useSharedKpiCandidatesQuery(
  pl3Code: MaybeRefOrGetter<string>,
  supervisorPositionId: MaybeRefOrGetter<string>,
  countries: MaybeRefOrGetter<string[]>,
  scope: 'catalog' | 'lines',
) {
  const resolvedPl3 = computed(() => toValue(pl3Code))
  const resolvedPosition = computed(() => toValue(supervisorPositionId))
  const resolvedCountries = computed(() => toValue(countries))
  return useQuery({
    queryKey: computed(() =>
      toolkitQueryKeys.candidates(
        scope,
        resolvedPl3.value,
        resolvedPosition.value,
        resolvedCountries.value,
      ),
    ),
    queryFn: () =>
      toolkitApi.candidates(resolvedPl3.value, resolvedPosition.value, resolvedCountries.value),
    enabled: computed(() => {
      if (!resolvedPl3.value || !resolvedPosition.value) return false
      return scope === 'catalog' || resolvedCountries.value.length > 0
    }),
    placeholderData: scope === 'lines' ? undefined : keepPreviousData,
  })
}
