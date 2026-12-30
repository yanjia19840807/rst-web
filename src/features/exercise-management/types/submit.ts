import type { ApprovalWorkspaceView } from '@/features/approval/types'

/** Approval/types is the source of truth for workflow action shapes. */
export type { ActionView as WorkflowActionView } from '@/features/approval/types'

import type { TimesheetAlignmentView } from '@/features/timesheet-alignment/types'
import type { ActionView, ScopeView, StepView } from '@/features/approval/types'

export interface MonthMismatch {
  month: string
  daily: string
  monthly: string
}

export interface ValidationDetail {
  reason: string
  comparedMonths?: number
  mismatches?: MonthMismatch[]
  ratio?: number | string | null
  tmsVolumeSum?: number | string | null
  dailyVolumeSum?: number | string | null
  missingDateCount?: number | null
  missingDates?: string[] | null
  threshold?: number | string | null
  denominatorSource?: string | null
  monthlyMonthCount?: number | null
}

export type ValidationRuleCode = 'DAILY_VS_MONTHLY' | 'TMS_RATIO' | 'DAILY_SIZING_OMITTED'
export type ValidationSeverity = 'OK' | 'WARNING' | 'SEVERE'

/** Failure grade is fixed per rule, same as the API ValidationRule enum. */
export const VALIDATION_RULES: Record<ValidationRuleCode, { severity: ValidationSeverity }> = {
  DAILY_VS_MONTHLY: { severity: 'WARNING' },
  TMS_RATIO: { severity: 'WARNING' },
  DAILY_SIZING_OMITTED: { severity: 'WARNING' },
}

export interface ValidationFinding {
  ruleCode: ValidationRuleCode
  severity: ValidationSeverity
  detail: ValidationDetail | null
}

export interface SubmitPreview {
  scenarioId: string
  findings: ValidationFinding[]
  remarksRequired: boolean
  submitBlocked: boolean
  timesheetAlignment?: TimesheetAlignmentView | null
  nextStep?: string | null
  nextPositionId?: string | null
  nextHandlerName?: string | null
  nextHandlerCcgid?: string | null
  nextHandler?: import('@/lib/auditActor').AuditActor | null
}

export interface SubmitRequest {
  remarks?: string | null
  requestId?: string | null
}

export interface SubmittedDetails {
  exerciseId: string
  exerciseCode: string
  workflowStatus: string
  submittedAt: string
  scenarioId: string
  scenarioName: string | null
  submissionId: string
  submissionStatus: string
  currentStep: number | null
  requiredRole?: string | null
  remarks: string | null
  scopes: ScopeView[]
  steps: StepView[]
  actions: ActionView[]
  canDecide?: boolean
  workspace?: ApprovalWorkspaceView
  findings?: ValidationFinding[]
}
