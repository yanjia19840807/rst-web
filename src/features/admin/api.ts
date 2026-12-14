import { ApiError, apiHeaders } from '@/api/client'
import { triggerDownload } from '@/features/exercise-management/downloadBlob'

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

/** Download a restorable SQL snapshot. The file is held in memory until the browser saves it. */
export async function downloadDatabaseBackup() {
  const response = await fetch(`${API_BASE_URL}/api/v1/admin/database-backup`, {
    credentials: 'include',
    headers: apiHeaders(undefined, { json: false }),
  })
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ProblemBody | null
    const code = problemCode(body?.type)
    const detail = body?.detail || body?.title || 'Backup failed.'
    throw new ApiError(code ? `${detail} (${code})` : detail, response.status, code)
  }
  const disposition = response.headers.get('Content-Disposition') || ''
  const match = /filename="?([^"]+)"?/.exec(disposition)
  const blob = await response.blob()
  triggerDownload(blob, match?.[1] || 'rst-backup.sql')
}
