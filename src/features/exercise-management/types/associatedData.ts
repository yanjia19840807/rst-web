import type { HolidayTypeValue } from '../weekendCodes'

export interface TeamSetup {
  agentsLt6m: number | null
  agents6To24m: number | null
  agents24To48m: number | null
  agentsGt48m: number | null
  deliveryHc: number | null
  workingHoursPerDay: number | null
  paidLeaveDays: number | null
  otherLeaveDays: number | null
  weekendCode: string | null
  availabilityRatio: number | null
  automationRatio: number | null
  capacityRatio: number | null
  maxOvertimeMinutes: number | null
  slaType: string | null
  slaTargetRatio: number | null
  slaTurnaroundMinutes: number | null
  slaStartTime: string | null
  slaEndTime: string | null
  slaWeekendEnabled: boolean | null
  weekendShiftHc: number | null
  skeletonRatio: number | null
  totalAgents: number | null
  averageTenureYears: number | null
  workingDaysPerYear: number | null
  maxCapacityDays: number | null
  dailyCapacityPerAgent: number | null
  version: number
}

export type TeamSetupRequest = Omit<
  TeamSetup,
  | 'deliveryHc'
  | 'workingHoursPerDay'
  | 'capacityRatio'
  | 'totalAgents'
  | 'averageTenureYears'
  | 'workingDaysPerYear'
  | 'maxCapacityDays'
  | 'dailyCapacityPerAgent'
  | 'version'
>

export interface Shift {
  id: string
  shiftNo: number
  startTime: string
  durationMinutes: number
  headcount: number
  weekendCode: string
}

export interface ShiftRequest {
  shiftNo: number
  startTime: string
  durationMinutes: number
  headcount: number
  weekendCode: string
}

export interface SupportItem {
  id: string
  lineageId: string
  categoryId: string | null
  category: string
  activity: string
  frequencyCode: string
  volume: number
  unitOfMeasure: string
  workloadPerUnitMinutes: number
  annualMultiplier: number | null
  workloadPerYearHours: number | null
  supportFte: number | null
  comments: string | null
}

export interface SupportItemRequest {
  categoryId: string
  activity: string
  frequencyCode: string
  volume: number
  unitOfMeasure: string
  workloadPerUnitMinutes: number
  comments?: string | null
}

export interface Holiday {
  id: string
  holidayDate: string
  holidayName: string
  holidayType: HolidayTypeValue
}

export interface HolidayRequest {
  holidayDate: string
  holidayName: string
  holidayType: HolidayTypeValue
}

export interface CalendarView {
  holidays: Holiday[]
}

export interface CalendarRequest {
  holidays?: HolidayRequest[]
}

export interface MonthlyVolume {
  id: string
  month: string
  actualVolume: number | null
  commercialRatio: number | null
  sourceType: string | null
  importBatchId?: string | null
}

export interface MonthlyVolumeRequest {
  month: string
  actualVolume?: number | null
  commercialRatio?: number | null
}

export interface DailyVolume {
  id: string
  volumeDate: string
  actualVolume: number | null
  dailyAdjustmentRatio: number | null
  sourceType: string | null
  importBatchId?: string | null
}

export interface DailyVolumeRequest {
  volumeDate: string
  actualVolume?: number | null
  dailyAdjustmentRatio?: number | null
}

export interface SlotVolume {
  id: string
  slotStartAt: string
  slotEndAt: string
  actualVolume: number | null
  sourceType: string | null
  importBatchId?: string | null
}

export interface SlotVolumeRequest {
  slotStartAt: string
  slotEndAt: string
  actualVolume: number | null
}

export interface VolumeSeriesImportPreview {
  grain: 'MONTHLY' | 'DAILY'
  fileRowCount: number
  overwritten: string[]
  added: string[]
  kept: string[]
}

export interface SlotImportPreview {
  startDate: string
  weeks: number
  fileRowCount: number
  paddedCount: number
  blankVolumeCount: number
  totalSlots: number
  currentStartDate: string | null
  currentWeeks: number | null
}

export interface SlotImportResult {
  startDate: string
  weeks: number
  fileRowCount: number
  paddedCount: number
  blankVolumeCount: number
  totalSlots: number
  volumes: SlotVolume[]
  notices: string[]
}

export interface CycleTimeBaselineFile {
  id: string
  fileName: string
  mimeType: string
  sizeBytes: number | null
  webUrl: string
  displayOrder: number
}

export interface TmsRatio {
  reason: string
  ratio: number | null
  tmsVolumeSum: number
  dailyVolumeSum: number
  missingDateCount: number
  threshold: number
  denominatorSource?: string | null
  monthlyMonthCount?: number | null
}

export interface CycleTimeBaseline {
  id: string
  baselineType: string
  medianSeconds: number
  sampleCount: number | null
  calculationMethod: string | null
  manualReason: string | null
  active: boolean
  calculatedAt: string
  files?: CycleTimeBaselineFile[]
  tmsRatio?: TmsRatio | null
}

export interface ExerciseTmsSession {
  sessionNo: string
  reference: string
  agentName: string
  toolkitName: string
  subtaskName: string
  processedVolume: number | null
  netDurationSeconds: number
  remarks: string | null
  cycleTimeSeconds: number | null
  zScore: number | null
  included: boolean
  exclusionReason: string | null
  startedAt: string
  endedAt: string | null
}

export interface PatchExerciseTmsSessionResult {
  session: ExerciseTmsSession
  baseline: CycleTimeBaseline | null
}

export interface CycleTimeChartPoint {
  date: string
  dailyMedianSeconds: number
  rollingMedianSeconds: number
  outlier: boolean
}

export interface CycleTimeChartView {
  points: CycleTimeChartPoint[]
  centerSeconds?: number | null
  upperControlLimitSeconds: number | null
  lowerControlLimitSeconds: number | null
  sampleCount: number
}

export interface PageResult<T> {
  items: T[]
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export interface ManualBaselineRequest {
  medianSeconds: number
  manualReason: string
  fileArtifactIds: string[]
}

export interface ToolkitMonthlyPoint {
  month: string
  actualVolume: number
}

export interface ToolkitDailyPoint {
  volumeDate: string
  actualVolume: number
}

export interface ToolkitVolumePoints {
  monthly: ToolkitMonthlyPoint[]
  daily: ToolkitDailyPoint[]
}
