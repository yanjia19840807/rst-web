import type { CenterSource, CenterSourceMode, SwitchPreview, SwitchPreviewFile } from './types'

const kinds: Record<CenterSourceMode, { org: string; kpi: string }> = {
  TIMESHEET: { org: 'Daily', kpi: 'Monthly' },
  MYHR_SKPI: { org: 'MyHR', kpi: 'SKPI' },
}

const kindLabels: Record<string, string> = {
  DAILY: 'Daily',
  MONTHLY: 'Monthly',
  MYHR: 'MyHR',
  SHARED_KPI: 'SKPI',
}

export function sourceModeLabel(mode: CenterSourceMode) {
  return mode === 'TIMESHEET' ? 'Timesheet' : 'MyHR + SKPI'
}

export function readyToSwitch(row: CenterSource) {
  return Boolean(row.pendingMode) && row.pendingOrgReady && row.pendingKpiReady
}

/** What a pending center waits for, or that an ADMIN can switch it now. */
export function pendingSwitchTitle(row: CenterSource) {
  if (!row.pendingMode) return ''
  if (readyToSwitch(row)) return `${row.center} is ready to switch to ${sourceModeLabel(row.pendingMode)}`
  const kind = kinds[row.pendingMode]
  const missing = [row.pendingOrgReady ? '' : kind.org, row.pendingKpiReady ? '' : kind.kpi]
  return `${row.center} is waiting for ${missing.filter(Boolean).join(' and ')}`
}

export function pendingSwitchBody(row: CenterSource) {
  if (!row.pendingMode) return ''
  const current = sourceModeLabel(row.mode)
  const next = readyToSwitch(row)
    ? 'Preview the impact, then confirm the switch.'
    : 'You can preview the impact and confirm the switch after it syncs.'
  return `Still reading ${current}. ${next} Choosing ${current} again cancels it.`
}

export function previewFilesText(files: SwitchPreviewFile[]) {
  return files
    .map((file) => `${kindLabels[file.kind] ?? file.kind} ${file.period || file.syncDate || ''}`.trim())
    .join(', ')
}

export function attentionTotal(preview: SwitchPreview) {
  return preview.sections.reduce((sum, section) => sum + section.attention, 0)
}
