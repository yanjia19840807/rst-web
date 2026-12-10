/**
 * Any visit that already has a running session must offer continue, pause, or end.
 * A visit with no running session stays quiet, so a session started afterwards is not interrupted.
 * A start or resume rejected with active-session-exists is handled separately and always reopens
 * the prompt, including when this page had not loaded that session yet.
 */
export function recoverRunningSession(status: string | null): 'prompt' | 'dismiss' {
  return status === 'running' ? 'prompt' : 'dismiss'
}

export function isActiveSessionConflict(error: unknown): boolean {
  return Boolean(
    error &&
      typeof error === 'object' &&
      'code' in error &&
      (error as { code?: unknown }).code === 'active-session-exists',
  )
}

/** Session number carried on the conflict, or named in the detail sentence. */
export function sessionNoFromConflict(error: unknown): string | null {
  if (error && typeof error === 'object' && 'sessionNo' in error) {
    const value = (error as { sessionNo?: unknown }).sessionNo
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  const message = error instanceof Error ? error.message : ''
  const match = /Session (TMS-\S+) is still running/.exec(message)
  return match?.[1] ?? null
}
