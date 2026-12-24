import type { ToolkitScopeAgentsView } from './types'

export function scopeAgentsHint() {
  return 'Read-only. Agents come from the current reporting line. The PL3 must still be in this Center’s current process scope. Customer Country, Carrier, and Site do not change this list.'
}

export function scopeAgentsEmptyText(view: ToolkitScopeAgentsView | undefined, ready: boolean) {
  if (!ready) return 'Select PL3 to see Agents who can use this Toolkit.'
  if (!view) return 'Could not load Agents for this Toolkit.'
  if (view.emptyReason === 'PROCESS_OUT_OF_SCOPE') {
    return 'This PL3 is no longer in the current process scope, so no Agent can use this Toolkit.'
  }
  if (view.emptyReason === 'NO_AGENTS' || view.total === 0) {
    return 'No occupied Agent seat currently reports to this Supervisor position.'
  }
  return ''
}

export function scopeAgentsFilterEmptyText() {
  return 'No Agents match this filter.'
}
