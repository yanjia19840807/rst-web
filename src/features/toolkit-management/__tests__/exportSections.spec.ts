import { describe, expect, it } from 'vitest'

import {
  defaultExportSections,
  orderedExportSections,
  toggleAllExportSections,
  toggleExportSection,
  toggleVolumeExportSections,
  volumeExportState,
} from '../exportSections'

describe('exportSections', () => {
  it('defaults to every export section', () => {
    expect(defaultExportSections()).toEqual([
      'toolkit',
      'subtasks',
      'sharedKpi',
      'teamSetup',
      'support',
      'calendar',
      'monthlyVolume',
      'dailyVolume',
      'slotVolume',
      'tms',
    ])
  })

  it('keeps selected sections in workbook order', () => {
    expect(orderedExportSections(['tms', 'toolkit', 'dailyVolume'])).toEqual([
      'toolkit',
      'dailyVolume',
      'tms',
    ])
  })

  it('keeps Toolkit Info selected', () => {
    expect(orderedExportSections(['tms'])).toEqual(['toolkit', 'tms'])
    expect(toggleExportSection(defaultExportSections(), 'toolkit', false)).toEqual(
      defaultExportSections(),
    )
  })

  it('toggles one section without changing the others', () => {
    const withoutSubtasks = toggleExportSection(defaultExportSections(), 'subtasks', false)
    expect(withoutSubtasks).not.toContain('subtasks')
    expect(withoutSubtasks).toContain('toolkit')
    expect(withoutSubtasks).toHaveLength(9)
    expect(toggleExportSection(withoutSubtasks, 'subtasks', true)).toEqual(defaultExportSections())
  })

  it('selects every section or leaves only Toolkit Info', () => {
    expect(toggleAllExportSections(false)).toEqual(['toolkit'])
    expect(toggleAllExportSections(true)).toEqual(defaultExportSections())
  })

  it('treats Volume Input as a parent of Monthly, Daily, and Per-slot', () => {
    const withoutDaily = toggleExportSection(defaultExportSections(), 'dailyVolume', false)
    expect(volumeExportState(withoutDaily)).toEqual({ all: false, some: true })

    const withoutVolume = toggleVolumeExportSections(defaultExportSections(), false)
    expect(withoutVolume).toEqual([
      'toolkit',
      'subtasks',
      'sharedKpi',
      'teamSetup',
      'support',
      'calendar',
      'tms',
    ])
    expect(volumeExportState(withoutVolume)).toEqual({ all: false, some: false })
    expect(volumeExportState(toggleVolumeExportSections(withoutVolume, true))).toEqual({
      all: true,
      some: false,
    })
  })
})
