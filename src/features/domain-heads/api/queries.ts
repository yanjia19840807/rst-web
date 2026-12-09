import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, toValue, type MaybeRefOrGetter } from 'vue'

import { domainHeadApi } from '../api'

export const domainHeadQueryKeys = {
  all: ['center-roles'] as const,
  centers: () => [...domainHeadQueryKeys.all, 'centers'] as const,
  page: (center?: string) => [...domainHeadQueryKeys.all, 'page', center ?? ''] as const,
  positions: (center?: string) => [...domainHeadQueryKeys.all, 'positions', center ?? ''] as const,
}

const keptList = { staleTime: Infinity, refetchOnWindowFocus: false } as const

export function useDomainHeadCentersQuery(enabled: () => boolean) {
  return useQuery({
    queryKey: domainHeadQueryKeys.centers(),
    queryFn: () => domainHeadApi.centers(),
    enabled: computed(() => enabled()),
    ...keptList,
  })
}

export function useCenterPositionsQuery(
  center: MaybeRefOrGetter<string | undefined>,
  enabled: () => boolean = () => true,
) {
  return useQuery({
    queryKey: computed(() => domainHeadQueryKeys.positions(toValue(center))),
    queryFn: () => domainHeadApi.positions(toValue(center)),
    enabled: computed(() => enabled() && Boolean(toValue(center)?.trim())),
    ...keptList,
  })
}

export function useDomainHeadsQuery(
  center: MaybeRefOrGetter<string | undefined>,
  enabled: () => boolean = () => true,
) {
  return useQuery({
    queryKey: computed(() => domainHeadQueryKeys.page(toValue(center))),
    queryFn: () => domainHeadApi.page(toValue(center)),
    enabled: computed(() => enabled()),
    placeholderData: keepPreviousData,
    ...keptList,
  })
}
