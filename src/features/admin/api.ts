import { ApiError, apiHeaders, apiRequest, withErrorId } from '@/api/client'
import { triggerDownload } from '@/features/exercise-management/downloadBlob'

import type { BackupContent, BackupInspection, DatabaseOverview, RestoreRun } from './types'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || ''

type ProblemBody = {
  detail?: string
  title?: string
  type?: string
}

function problemCode(type?: string) {
  if (!type) return undefined
  const marker = '/problems/'
  const index = type.lastIndexOf(marker)
  return index >= 0 ? type.slice(index + marker.length) : undefined
}

const DATABASE_PATH = '/api/v1/admin/database'
/** Raw request body: a backup is larger than the multipart limit of the server. */
const FILE_HEADERS = { 'Content-Type': 'application/octet-stream' }

export const databaseApi = {
  overview: () => apiRequest<DatabaseOverview>(DATABASE_PATH),
  inspect: (file: File) =>
    apiRequest<BackupInspection>(`${DATABASE_PATH}/restore/inspect`, {
      method: 'POST',
      headers: FILE_HEADERS,
      body: file,
    }),
  restore: (file: File, confirm: string) =>
    apiRequest<RestoreRun>(
      `${DATABASE_PATH}/restore?${new URLSearchParams({ confirm, fileName: file.name })}`,
      { method: 'POST', headers: FILE_HEADERS, body: file },
    ),
  undo: (confirm: string) =>
    apiRequest<RestoreRun>(`${DATABASE_PATH}/restore/undo?${new URLSearchParams({ confirm })}`, {
      method: 'POST',
    }),
}

/** Download a restorable backup. The file is held in memory until the browser saves it. */
export async function downloadDatabaseBackup(content: BackupContent) {
  const response = await fetch(`${API_BASE_URL}${DATABASE_PATH}/backup?content=${content}`, {
    credentials: 'include',
    headers: apiHeaders(undefined, { json: false }),
  })
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ProblemBody | null
    const code = problemCode(body?.type)
    const detail = body?.detail || body?.title || 'Backup failed.'
    const message = code ? `${detail} (${code})` : detail
    throw new ApiError(withErrorId(message, response, body), response.status, code)
  }
  const disposition = response.headers.get('Content-Disposition') || ''
  const match = /filename="?([^"]+)"?/.exec(disposition)
  const blob = await response.blob()
  triggerDownload(blob, match?.[1] || 'rst-backup.sql.gz')
}
