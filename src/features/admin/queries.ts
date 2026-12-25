import { useQuery } from '@tanstack/vue-query'

import { databaseApi } from './api'

export const databaseOverviewKey = ['database', 'overview'] as const

/** Follows a running restore, including one started in another tab. */
export function useDatabaseOverviewQuery() {
  return useQuery({
    queryKey: databaseOverviewKey,
    queryFn: databaseApi.overview,
    refetchInterval: (query) => (query.state.data?.latest?.state === 'RUNNING' ? 1_000 : 15_000),
  })
}
