export function processMappingHint() {
  return 'Map this toolkit to Center hierarchy, customer countries, and Shared KPI split.'
}

export function toolkitInfoHint() {
  return 'Center hierarchy, customer countries, and Shared KPI split.'
}

export function combineSubtaskTimeHint() {
  return "Yes: SYSTEM baseline is the sum of each subtask's median. No: SYSTEM baseline is the median of all included sessions."
}

export function referenceRequiredHint() {
  return 'Yes: TMS start, pause, and end require a Reference. No: Reference is optional.'
}

export function missingHierarchyTitle() {
  return 'No organization data'
}

export function missingHierarchyBody() {
  return 'No current Center hierarchy is available. Process mapping lists will stay empty until organization data is synced.'
}

export function missingSharedKpiToast() {
  return 'Remove or replace Shared KPI lines that are missing from the current Shared KPI scope.'
}

export function currentScopeSnapshot() {
  return 'current Shared KPI scope'
}

export function currentHcSource() {
  return 'Delivery HC'
}

export function freezeSyncHint(syncDate: string) {
  return `current sync ${syncDate}`
}

export function agentToolkitScopeHint() {
  return 'Toolkits authorized by your current assignment.'
}

export function noMatchingToolkitHint() {
  return 'No active Toolkit matches your current assignment.'
}

export function mailAddressSource() {
  return 'organization record'
}

export function missingMailTitle() {
  return 'No email on this account'
}

export function missingMailBody() {
  return 'RST will skip mail until an email is available for you. Preferences can still be saved.'
}
