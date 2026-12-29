import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'

import { systemApi } from './api'
import type { Connections } from './types'

const connectionsKey = ['system', 'connections'] as const

export function useConnectionsQuery() {
  return useQuery({
    queryKey: connectionsKey,
    queryFn: () => systemApi.connections(),
  })
}

/** Skips the answers the server kept from the last minute. */
export function useCheckAgainMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => systemApi.connections(true),
    onSuccess: (connections) => queryClient.setQueryData(connectionsKey, connections),
  })
}

export function useCheckConnectionMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: systemApi.checkConnection,
    onSuccess: (checked) =>
      queryClient.setQueryData<Connections>(
        connectionsKey,
        (current) =>
          current && {
            ...current,
            items: current.items.map((item) => (item.id === checked.id ? checked : item)),
          },
      ),
  })
}

export function useTestMailMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: systemApi.sendTestMail,
    onSuccess: (mail) =>
      queryClient.setQueryData<Connections>(
        connectionsKey,
        (current) => current && { ...current, mail },
      ),
  })
}

export function useSystemOverviewQuery(zone: string) {
  return useQuery({
    queryKey: ['system', 'overview', zone],
    queryFn: () => systemApi.overview(zone),
  })
}
