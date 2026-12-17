import { useMutation, useQueryClient } from '@tanstack/vue-query'

import { domainHeadApi } from '../api'
import type { SaveDomainHeadsRequest } from '../types'
import { domainHeadQueryKeys } from './queries'

export function useSaveDomainHeads() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: SaveDomainHeadsRequest) => domainHeadApi.save(body),
    onSuccess: (page) => {
      queryClient.setQueryData(domainHeadQueryKeys.page(page.center), page)
      // An LTH loads this page without a center query, so that cache entry must update too.
      queryClient.setQueryData(domainHeadQueryKeys.page(undefined), page)
    },
  })
}
