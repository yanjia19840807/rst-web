/**
 * A signed-out recovery prompts only when the loaded current session is still running.
 * Any other settled result drops the flag so a later, newly started session is not interrupted.
 */
export function recoverRunningSession(
  expired: boolean,
  status: string | null,
): 'prompt' | 'dismiss' | 'ignore' {
  if (!expired) return 'ignore'
  if (status === 'running') return 'prompt'
  return 'dismiss'
}
