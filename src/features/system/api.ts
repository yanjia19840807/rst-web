import { apiRequest } from '@/api/client'

import type { Connection, Connections, MailState, SystemOverview } from './types'

const base = '/api/v1/admin/system'

export const systemApi = {
  connections: (refresh = false) =>
    apiRequest<Connections>(`${base}/connections${refresh ? '?refresh=true' : ''}`),
  checkConnection: (id: string) =>
    apiRequest<Connection>(`${base}/connections/${encodeURIComponent(id)}`),
  sendTestMail: (recipient: string) =>
    apiRequest<MailState>(`${base}/mail-test`, {
      method: 'POST',
      body: JSON.stringify({ recipient }),
    }),
  overview: (zone: string) =>
    apiRequest<SystemOverview>(`${base}/overview?${new URLSearchParams({ zone })}`),
}
