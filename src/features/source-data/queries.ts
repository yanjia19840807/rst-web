import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'

import { sourceDataApi } from './api'
import type { SourceHcQuery, SourceTableQuery } from './types'

export const sourceDataQueryKeys = {
  all: ['source-data'] as const,
  centers: ['source-data', 'centers'] as const,
  switchPreview: (center: string) => ['source-data', 'switch-preview', center] as const,
  sites: ['source-data', 'sites'] as const,
  active: ['source-data', 'active'] as const,
  current: (center: string) => ['source-data', 'current', center] as const,
  people: (query: SourceTableQuery) => ['source-data', 'people', query] as const,
  positions: (query: SourceTableQuery) => ['source-data', 'positions', query] as const,
  seats: (query: SourceTableQuery) => ['source-data', 'seats', query] as const,
  processes: (query: SourceTableQuery) => ['source-data', 'processes', query] as const,
  deliveryHc: (query: SourceHcQuery) => ['source-data', 'delivery-hc', query] as const,
  referential: ['source-data', 'referential'] as const,
  referentialProcesses: ['source-data', 'referential', 'processes'] as const,
  referentialCountries: ['source-data', 'referential', 'countries'] as const,
  referentialMappings: ['source-data', 'referential', 'country-mappings'] as const,
}

export function useCenterSourcesQuery() {
  return useQuery({
    queryKey: sourceDataQueryKeys.centers,
    queryFn: () => sourceDataApi.centers(),
  })
}

/** Always recomputed on open, so the token matches the files that are current now. */
export function useSwitchPreviewQuery(
  center: MaybeRefOrGetter<string>,
  enabled: MaybeRefOrGetter<boolean>,
) {
  return useQuery({
    queryKey: computed(() => sourceDataQueryKeys.switchPreview(toValue(center))),
    queryFn: () => sourceDataApi.switchPreview(toValue(center)),
    enabled: computed(() => toValue(enabled) && Boolean(toValue(center))),
    gcTime: 0,
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  })
}

export function useSiteMappingsQuery(enabled: MaybeRefOrGetter<boolean>) {
  return useQuery({
    queryKey: sourceDataQueryKeys.sites,
    queryFn: () => sourceDataApi.sites(),
    enabled: computed(() => toValue(enabled)),
  })
}

export function useActiveSourceFilesQuery(enabled: MaybeRefOrGetter<boolean>) {
  return useQuery({
    queryKey: sourceDataQueryKeys.active,
    queryFn: () => sourceDataApi.active(),
    enabled: computed(() => toValue(enabled)),
  })
}

const keptList = { staleTime: Infinity, refetchOnWindowFocus: false } as const

export function useCurrentSourceQuery(
  center: MaybeRefOrGetter<string>,
  enabled: MaybeRefOrGetter<boolean> = true,
) {
  const resolved = computed(() => toValue(center))
  return useQuery({
    queryKey: computed(() => sourceDataQueryKeys.current(resolved.value)),
    queryFn: () => sourceDataApi.current(resolved.value),
    enabled: computed(() => toValue(enabled) && Boolean(resolved.value)),
    ...keptList,
  })
}

function tableQuery<T extends { center: string }>(
  query: MaybeRefOrGetter<T>,
  enabled: MaybeRefOrGetter<boolean>,
) {
  const resolved = computed(() => toValue(query))
  return {
    resolved,
    options: {
      enabled: computed(() => toValue(enabled) && Boolean(resolved.value.center)),
      placeholderData: keepPreviousData,
      ...keptList,
    },
  }
}

export function useSourcePeopleQuery(
  query: MaybeRefOrGetter<SourceTableQuery>,
  enabled: MaybeRefOrGetter<boolean>,
) {
  const { resolved, options } = tableQuery(query, enabled)
  return useQuery({
    queryKey: computed(() => sourceDataQueryKeys.people(resolved.value)),
    queryFn: () => sourceDataApi.people(resolved.value),
    ...options,
  })
}

export function useSourcePositionsQuery(
  query: MaybeRefOrGetter<SourceTableQuery>,
  enabled: MaybeRefOrGetter<boolean>,
) {
  const { resolved, options } = tableQuery(query, enabled)
  return useQuery({
    queryKey: computed(() => sourceDataQueryKeys.positions(resolved.value)),
    queryFn: () => sourceDataApi.positions(resolved.value),
    ...options,
  })
}

export function useSourceSeatsQuery(
  query: MaybeRefOrGetter<SourceTableQuery>,
  enabled: MaybeRefOrGetter<boolean>,
) {
  const { resolved, options } = tableQuery(query, enabled)
  return useQuery({
    queryKey: computed(() => sourceDataQueryKeys.seats(resolved.value)),
    queryFn: () => sourceDataApi.seats(resolved.value),
    ...options,
  })
}

export function useSourceProcessesQuery(
  query: MaybeRefOrGetter<SourceTableQuery>,
  enabled: MaybeRefOrGetter<boolean>,
) {
  const { resolved, options } = tableQuery(query, enabled)
  return useQuery({
    queryKey: computed(() => sourceDataQueryKeys.processes(resolved.value)),
    queryFn: () => sourceDataApi.processes(resolved.value),
    ...options,
  })
}

function referentialQuery<T>(
  queryKey: readonly unknown[],
  queryFn: () => Promise<T>,
  enabled: MaybeRefOrGetter<boolean>,
) {
  return useQuery({
    queryKey,
    queryFn,
    enabled: computed(() => toValue(enabled)),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  })
}

export function useReferentialProcessesQuery(enabled: MaybeRefOrGetter<boolean>) {
  return referentialQuery(
    sourceDataQueryKeys.referentialProcesses,
    () => sourceDataApi.referentialProcesses(),
    enabled,
  )
}

export function useReferentialCountriesQuery(enabled: MaybeRefOrGetter<boolean>) {
  return referentialQuery(
    sourceDataQueryKeys.referentialCountries,
    () => sourceDataApi.referentialCountries(),
    enabled,
  )
}

export function useReferentialMappingsQuery(enabled: MaybeRefOrGetter<boolean>) {
  return referentialQuery(
    sourceDataQueryKeys.referentialMappings,
    () => sourceDataApi.referentialMappings(),
    enabled,
  )
}

export function useSourceDeliveryHcQuery(
  query: MaybeRefOrGetter<SourceHcQuery>,
  enabled: MaybeRefOrGetter<boolean>,
) {
  const { resolved, options } = tableQuery(query, enabled)
  return useQuery({
    queryKey: computed(() => sourceDataQueryKeys.deliveryHc(resolved.value)),
    queryFn: () => sourceDataApi.deliveryHc(resolved.value),
    ...options,
  })
}
