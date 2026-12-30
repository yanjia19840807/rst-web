import type { Holiday, SupportItem, TeamSetup } from '@/features/exercise-management/types/associatedData'
import type { TimesheetAlignmentView } from '@/features/timesheet-alignment/types'
import type { AuditActor } from '@/lib/auditActor'

export interface ToolkitSubtask {
  id: string
  name: string
  description: string | null
  displayOrder: number
  isDeleted: boolean
  enabled?: boolean
  referencedEnabledSessionCount?: number
  referencedDisabledSessionCount?: number
}

export interface SharedKpiKey {
  carrier: string
  site: string
  customerCountry: string
}

export interface SharedKpiCandidate extends SharedKpiKey {
  deliveryHc: number
}

export interface SupervisorToolkit {
  id: string
  name: string
  description: string | null
  supervisorPositionId: string
  center: string
  domain: string
  pl1: string
  pl2: string
  pl3Code: string
  pl3Name: string
  combineSubtasksTime: boolean
  referenceRequired: boolean
  subtasks: ToolkitSubtask[]
  sharedKpiSelections: SharedKpiKey[]
  version: number
  isDeleted: boolean
  enabled?: boolean
  referencedEnabledSessionCount?: number
  referencedDisabledSessionCount?: number
  syncedSessionCount?: number
  outOfSync?: boolean
  alignment?: TimesheetAlignmentView | null
  createdBy?: AuditActor | null
  createdAt?: string | null
  updatedBy?: AuditActor | null
}

export interface HierarchyOption {
  supervisorPositionId: string
  center: string
  domain: string
  pl1: string
  pl2: string
  pl3Code: string
  pl3Name: string
}

export interface ToolkitScopeAgent {
  ccgid: string
  name: string
  positionId: string
}

export interface ToolkitScopeAgentsQuery {
  center: string
  supervisorPositionId: string
  pl3Code: string
  query?: string
  page?: number
  pageSize?: number
  sort?: string
  direction?: string
}

export interface ToolkitScopeAgentsView {
  sourceMode: 'TIMESHEET' | 'MYHR_SKPI' | string
  processInScope: boolean
  emptyReason: 'NO_AGENTS' | 'PROCESS_OUT_OF_SCOPE' | null
  items: ToolkitScopeAgent[]
  page: number
  pageSize: number
  total: number
  totalPages: number
}

/** One supervisor position can own multiple PL3s; the select value must include both. */
export function hierarchyOptionKey(
  item: Pick<HierarchyOption, 'supervisorPositionId' | 'pl3Code'>,
): string {
  return `${item.supervisorPositionId}::${item.pl3Code}`
}

export interface ToolkitEditorPayload {
  name: string
  description: string
  supervisorPositionId: string
  center: string
  domain: string
  pl1: string
  pl2: string
  pl3Code: string
  pl3Name: string
  combineSubtasksTime: boolean
  referenceRequired: boolean
  subtasks: ToolkitSubtask[]
  sharedKpiSelections: SharedKpiKey[]
  version?: number
}

export interface ToolkitListQuery {
  name?: string
  pl3Name?: string
  pl3Code?: string
  center?: string
  domain?: string
  carrier?: string
  site?: string
  customerCountry?: string
  enabled?: boolean
  page?: number
  pageSize?: number
  sort?: string
  direction?: 'asc' | 'desc'
}

export type ToolkitPl3Option = {
  code: string
  name: string
}

export interface ToolkitListView {
  items: SupervisorToolkit[]
  page: number
  pageSize: number
  total: number
  totalPages: number
  pl3Names: string[]
  centers: string[]
  domains: string[]
  pl3s: ToolkitPl3Option[]
  carriers: string[]
  sites: string[]
  customerCountries: string[]
}

export interface ToolkitExerciseRef {
  id: string
  exerciseCode: string
  sizingMonth: string
  workflowStatus: string
  createdAt: string | null
  submittedAt: string | null
  validatedAt: string | null
}

export interface ToolkitMonthlyVolume {
  month: string
  actualVolume: number | null
  commercialRatio: number | null
}

export interface ToolkitDailyVolume {
  volumeDate: string
  actualVolume: number | null
  dailyAdjustmentRatio: number | null
}

export interface ToolkitSlotVolume {
  slotStartAt: string
  slotEndAt: string
  actualVolume: number | null
}

export interface ToolkitLatestState {
  sourceExercise: ToolkitExerciseRef | null
  teamSetup: TeamSetup | null
  support: SupportItem[]
  holidays: Holiday[]
  volumeSummary: {
    monthlyCount: number
    monthlyFrom: string | null
    monthlyTo: string | null
    dailyCount: number
    dailyFrom: string | null
    dailyTo: string | null
  }
  monthlyVolumes: ToolkitMonthlyVolume[]
  dailyVolumes: ToolkitDailyVolume[]
  slotVolumes: ToolkitSlotVolume[]
  exercises: ToolkitExerciseRef[]
}
