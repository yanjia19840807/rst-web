import { useMutation, useQueryClient } from '@tanstack/vue-query'

import { delegationApi } from '../api'
import type { AssignDelegationRequest, CreateDelegationRequest } from '../types'
import { delegationQueryKeys } from './queries'

function useDelegationMutation<TBody, TResult>(mutationFn: (body: TBody) => Promise<TResult>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: delegationQueryKeys.all })
    },
  })
}

export function useCreateDelegation() {
  return useDelegationMutation((body: CreateDelegationRequest) => delegationApi.create(body))
}

export function useAssignDelegation() {
  return useDelegationMutation((body: AssignDelegationRequest) => delegationApi.assign(body))
}

export function useRevokeDelegation() {
  return useDelegationMutation((id: string) => delegationApi.revoke(id))
}
