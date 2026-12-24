export const TOOLKIT_EXPORT_SECTIONS = [
  'toolkit',
  'subtasks',
  'sharedKpi',
  'teamSetup',
  'support',
  'calendar',
  'tms',
  'monthlyVolume',
  'dailyVolume',
  'slotVolume',
] as const

export type ToolkitExportSection = (typeof TOOLKIT_EXPORT_SECTIONS)[number]

export const REQUIRED_EXPORT_SECTION: ToolkitExportSection = 'toolkit'

export const VOLUME_EXPORT_SECTIONS = ['monthlyVolume', 'dailyVolume', 'slotVolume'] as const

export type VolumeExportSection = (typeof VOLUME_EXPORT_SECTIONS)[number]

export const TOOLKIT_EXPORT_GROUPS = [
  {
    key: 'toolkit',
    label: 'Toolkit',
    items: [
      { id: 'toolkit', label: 'Toolkit Info' },
      { id: 'subtasks', label: 'Subtasks' },
      { id: 'sharedKpi', label: 'Shared KPI' },
    ],
  },
  {
    key: 'associated',
    label: 'Associated Data',
    items: [
      { id: 'teamSetup', label: 'Team Setup' },
      { id: 'support', label: 'Production Support' },
      { id: 'calendar', label: 'Calendar' },
    ],
  },
  {
    key: 'tms',
    label: 'TMS',
    items: [{ id: 'tms', label: 'Completed TMS sessions' }],
  },
] as const

export const VOLUME_EXPORT_ITEMS = [
  { id: 'monthlyVolume', label: 'Monthly' },
  { id: 'dailyVolume', label: 'Daily' },
  { id: 'slotVolume', label: 'Per-slot' },
] as const

export function defaultExportSections(): ToolkitExportSection[] {
  return [...TOOLKIT_EXPORT_SECTIONS]
}

export function orderedExportSections(
  selected: readonly string[],
): ToolkitExportSection[] {
  const set = new Set(selected)
  set.add(REQUIRED_EXPORT_SECTION)
  return TOOLKIT_EXPORT_SECTIONS.filter((id) => set.has(id))
}

export function toggleExportSection(
  selected: readonly ToolkitExportSection[],
  id: ToolkitExportSection,
  checked: boolean,
): ToolkitExportSection[] {
  if (id === REQUIRED_EXPORT_SECTION) {
    return orderedExportSections(selected)
  }
  const next = new Set(selected)
  if (checked) next.add(id)
  else next.delete(id)
  return orderedExportSections([...next])
}

export function toggleAllExportSections(checked: boolean): ToolkitExportSection[] {
  return checked ? defaultExportSections() : [REQUIRED_EXPORT_SECTION]
}

export function toggleVolumeExportSections(
  selected: readonly ToolkitExportSection[],
  checked: boolean,
): ToolkitExportSection[] {
  const next = new Set(selected)
  for (const id of VOLUME_EXPORT_SECTIONS) {
    if (checked) next.add(id)
    else next.delete(id)
  }
  return orderedExportSections([...next])
}

export function volumeExportState(selected: readonly ToolkitExportSection[]) {
  const count = VOLUME_EXPORT_SECTIONS.filter((id) => selected.includes(id)).length
  return {
    all: count === VOLUME_EXPORT_SECTIONS.length,
    some: count > 0 && count < VOLUME_EXPORT_SECTIONS.length,
  }
}
