import type { AuditActor } from '@/lib/auditActor'

export interface ApprovalQueueItem {
  submissionId: string
  completedTaskId?: string | null
  exerciseId: string
  exerciseCode: string
  center?: string | null
  domain?: string | null
  pl1?: string | null
  pl2?: string | null
  pl3Name?: string | null
  toolkitName?: string | null
  sizingMonth?: string | null
  carriers?: string[] | null
  sites?: string[] | null
  customerCountries?: string[] | null
  supervisor?: string | null
  deliveryHc?: number | string | null
  rightSizingHc?: number | string | null
  productionSupport?: number | string | null
  capacityCreation?: number | string | null
  previousStep?: string | null
  previousActor?: string | null
  previousActorBy?: AuditActor | null
  previousStepAt?: string | null
  actedBy?: AuditActor | null
  agingDays?: number | null
  createdAt?: string | null
  submittedAt: string
  archivedAt?: string | null
  finalStatus?: string | null
  reviewDurationDays?: number | null
  status: string
  myDecision?: string | null
  myCompletedAt?: string | null
  completedStep?: string | null
  scopeChanged?: boolean
}

export interface ApprovalQueueMetrics {
  awaitingMe: number
  overdue: number
  dueWithin2Days: number
  highRisk: number
}

export interface ApprovalQueueView {
  items: ApprovalQueueItem[]
  page: number
  pageSize: number
  total: number
  totalPages: number
  metrics: ApprovalQueueMetrics
  toolkitNames: string[]
  pl3Names: string[]
  centers: string[]
  domains: string[]
  carriers: string[]
  sites: string[]
  customerCountries: string[]
}

export interface ApprovalQueueQuery {
  status?: string
  completed?: boolean
  exerciseCode?: string
  toolkitName?: string
  center?: string
  domain?: string
  pl3Name?: string
  carrier?: string
  site?: string
  customerCountry?: string
  sizingMonth?: string
  submittedFrom?: string
  submittedTo?: string
  completedFrom?: string
  completedTo?: string
  decision?: string
  page?: number
  pageSize?: number
  sort?: string
  direction?: 'asc' | 'desc'
}

export interface ScopeView {
  scopeLevel: string
  center: string
  site: string
  domain: string
  pl3Code: string
  carrier: string
  customerCountry: string
}

export interface StepView {
  stepNo: number
  requiredRoleCode: string
  assigneeCcgid: string | null
  assigneePositionId?: string | null
  assigneeDisplayName?: string | null
  routingStatus: string
}

export interface ActionView {
  stepNo: number
  actionType: string
  actorCcgid: string | null
  actorRoleCode: string | null
  actorDisplayName?: string | null
  comments: string | null
  actionAt: string
  requestId: string | null
  actedBy?: AuditActor | null
}

export interface ApprovalStatusBar {
  state: 'IN_PROGRESS' | 'NOW' | 'APPROVED' | 'RETURNED' | string
  label: string
  step?: string | null
  reviewer?: string | null
  reviewerBy?: AuditActor | null
}

export interface ApprovalCurrentHop {
  step?: string | null
  reviewer?: string | null
  reviewerBy?: AuditActor | null
}

export interface ApprovalHistoryRow {
  actionId: string
  stepNo: number
  step: string
  role: string
  actor?: string | null
  decision: string
  comments?: string | null
  completedAt: string
  mine?: boolean
  actedBy?: AuditActor | null
}

export interface NextHandlerOption {
  positionId: string
  name?: string | null
  ccgid?: string | null
}

export interface ApprovalWorkspaceView {
  mode: 'IN_PROGRESS' | 'COMPLETED'
  statusBar: ApprovalStatusBar
  currentHop?: ApprovalCurrentHop | null
  nextStep?: string | null
  nextPositionId?: string | null
  nextReviewer?: string | null
  nextHandlerCcgid?: string | null
  nextReviewerBy?: AuditActor | null
  nextHandlers?: NextHandlerOption[] | null
  history: ApprovalHistoryRow[]
}

export interface ApprovalDetailView {
  exerciseId: string
  exerciseCode: string
  workflowStatus: string
  submittedAt: string
  scenarioId: string
  scenarioName: string | null
  submissionId: string
  submissionStatus: string
  currentStep: number | null
  requiredRole: string
  remarks: string | null
  scopes: ScopeView[]
  steps: StepView[]
  actions: ActionView[]
  canDecide?: boolean
  workspace: ApprovalWorkspaceView
  findings?: import('@/features/exercise-management/types').ValidationFinding[]
}

export interface ApproveRequest {
  comments?: string | null
  requestId?: string | null
  nextPositionId?: string | null
}

export interface ReturnRequest {
  comments: string
  requestId?: string | null
}
