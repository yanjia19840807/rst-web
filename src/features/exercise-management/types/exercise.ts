import type { TimesheetAlignmentView } from '@/features/timesheet-alignment/types'
import type { AuditActor } from '@/lib/auditActor'
import type { SupervisorToolkit, ToolkitSubtask } from '@/features/toolkit-management/types'

import type { SlotVolume } from './associatedData'

export type WorkflowStatus =
  | 'IN_PROGRESS'
  | 'UNDER_REVIEW'
  | 'APPROVED'

export interface ExerciseKpiLine {
  id: string
  sourceSelectionId: string | null
  carrier: string
  site: string
  customerCountry: string
  deliveryHc: number
  valid: boolean
}

export interface ExerciseSubtask {
  id: string
  sourceToolkitSubtaskId: string | null
  name: string
  description: string | null
  displayOrder: number
  isDeleted: boolean
  enabled?: boolean
}

export interface Exercise {
  id: string
  exerciseCode: string
  toolkitId: string
  sizingMonth: string
  slotStartDate: string | null
  slotWeeks: number | null
  tmsFrom: string | null
  tmsTo: string | null
  workflowStatus: WorkflowStatus
  submissionStatus?: string | null
  officialScenarioId: string | null
  submittedAt: string | null
  canDelete: boolean
  canSubmit: boolean
  canEdit: boolean
  version: number
  createdAt: string
  currentStep?: number | null
  requiredRole?: string | null
  currentReviewer?: string | null
  currentReviewerBy?: AuditActor | null
  lastDecisionComment?: string | null
  deliveryHc?: number | string | null
  rightSizingHc?: number | string | null
  productionSupport?: number | string | null
  capacityCreation?: number | string | null
  agingDays?: number | null
  archivedAt?: string | null
  createdBy?: AuditActor | null
  updatedBy?: AuditActor | null
  snapshot: {
    toolkit: Pick<
      SupervisorToolkit,
      | 'id'
      | 'name'
      | 'center'
      | 'domain'
      | 'pl1'
      | 'pl2'
      | 'pl3Code'
      | 'pl3Name'
      | 'combineSubtasksTime'
      | 'enabled'
      | 'version'
    > & { referenceRequired?: boolean }
    subtasks: ExerciseSubtask[] | ToolkitSubtask[]
    sharedKpis: ExerciseKpiLine[]
    timesheetSyncDate: string
  }
  timesheetAlignment?: TimesheetAlignmentView | null
}

export interface CommittedResultsStatus {
  scenarioCount: number
}

export interface ExerciseListQuery {
  tab?: 'IN_PROGRESS' | 'VALIDATED' | 'ARCHIVED'
  exerciseCode?: string
  toolkitName?: string
  center?: string
  domain?: string
  pl3Name?: string
  carrier?: string
  site?: string
  customerCountry?: string
  workflowStatus?: string
  reviewStage?: string
  handler?: string
  officialScenario?: string
  sizingMonth?: string
  createdFrom?: string
  createdTo?: string
  submittedFrom?: string
  submittedTo?: string
  archivedFrom?: string
  archivedTo?: string
  page?: number
  pageSize?: number
  sort?: string
  direction?: 'asc' | 'desc'
}

export interface ExerciseReviewerOption {
  name: string
  email?: string | null
  ccgid?: string | null
}

export interface ExerciseListView {
  items: Exercise[]
  page: number
  pageSize: number
  total: number
  totalPages: number
  toolkitNames: string[]
  pl3Names: string[]
  centers: string[]
  domains: string[]
  carriers: string[]
  sites: string[]
  customerCountries: string[]
  reviewers: ExerciseReviewerOption[]
}

export interface CreateExerciseInput {
  toolkitId: string
  sizingMonth: string
}

export interface CreateExerciseResult {
  exercise: Exercise
  notices: string[]
}

export interface UpdateExercisePeriodsInput {
  sizingMonth: string
}

export interface UpdateTmsPeriodInput {
  tmsFrom: string
  tmsTo: string
}

export interface UpdateSlotPeriodInput {
  slotStartDate: string
  slotWeeks: number
}

export interface UpdateSlotPeriodResult {
  exercise: Exercise
  volumes: SlotVolume[]
  notices: string[]
}

export interface UpdateExercisePeriodsResult {
  exercise: Exercise
  notices: string[]
}

export interface ToolkitRefreshDiff {
  field: string
  currentValue: string
  nextValue: string
}

export interface ToolkitRefreshPreview {
  changed: boolean
  blocked: boolean
  blockReason: string | null
  diffs: ToolkitRefreshDiff[]
  willRecalculateSystemMedian: boolean
  manualMedianKept: boolean
}
