import { apiRequest } from '@/api/client'

import type { AuditPage, AuditQuery } from './types'

export const auditApi = {
  list: (query: AuditQuery) => {
    const params = new URLSearchParams({
      page: String(query.page),
      pageSize: String(query.pageSize),
    })
    if (query.from) params.set('from', query.from)
    if (query.to) params.set('to', query.to)
    if (query.entityType) params.set('entityType', query.entityType)
    if (query.action) params.set('action', query.action)
    const person = query.q.trim()
    if (person) params.set('q', person)
    return apiRequest<AuditPage>(`/api/v1/admin/audit-events?${params.toString()}`)
  },
}
