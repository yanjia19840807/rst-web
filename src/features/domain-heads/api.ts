import { apiRequest } from '@/api/client'

import type { CenterPosition, DomainHeadPage, SaveDomainHeadsRequest } from './types'

const base = '/api/v1/center-roles'

export const domainHeadApi = {
  centers: () => apiRequest<string[]>(`${base}/centers`),
  page: (center?: string) => {
    const params = new URLSearchParams()
    if (center?.trim()) params.set('center', center.trim())
    const query = params.toString()
    return apiRequest<DomainHeadPage>(query ? `${base}?${query}` : base)
  },
  positions: (center?: string) => {
    const params = new URLSearchParams()
    if (center?.trim()) params.set('center', center.trim())
    const query = params.toString()
    return apiRequest<CenterPosition[]>(query ? `${base}/positions?${query}` : `${base}/positions`)
  },
  save: (body: SaveDomainHeadsRequest) =>
    apiRequest<DomainHeadPage>(base, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
}
