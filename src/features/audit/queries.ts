import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'

import { auditApi } from './api'
import type { AuditQuery } from './types'

export function useAuditEventsQuery(query: MaybeRefOrGetter<AuditQuery>) {
  return useQuery({
    queryKey: computed(() => {
      const value = toValue(query)
      return ['audit-events', value] as const
    }),
    queryFn: () => auditApi.list(toValue(query)),
    placeholderData: keepPreviousData,
  })
}
