import { useMutation, useQueryClient } from '@tanstack/vue-query'

import { approvalQueryKeys } from '@/features/approval/api/queries'
import { governanceQueryKeys } from '@/features/governance-reports/api/queries'

import { exerciseApi } from '../api'
import type {
  CalendarRequest,
  CalendarView,
  CommitScenarioRequest,
  CommitScenarioResults,
  CreateExerciseInput,
  CreateScenarioRequest,
  UpdateScenarioIdentityRequest,
  CycleTimeBaseline,
  DailyVolume,
  DailyVolumeRequest,
  ManualBaselineRequest,
  MonthlyVolume,
  MonthlyVolumeRequest,
  ShiftRequest,
  SlotImportResult,
  SlotVolume,
  SlotVolumeRequest,
  Exercise,
  Scenario,
  SubmitRequest,
  SupportItemRequest,
  TeamSetup,
  TeamSetupRequest,
  UpdateExercisePeriodsInput,
  UpdateTmsPeriodInput,
  UpdateSlotPeriodInput,
  UpdateSlotPeriodResult,
} from '../types'
import { exerciseQueryKeys } from './queries'
import {
  forgetTargets,
  scopeFromClearNotice,
  type ResultClearScope,
  type SimForgetTarget,
} from '../resultClear'

type QueryClient = ReturnType<typeof useQueryClient>

function isExerciseScopedQuery(queryKey: readonly unknown[], exerciseId: string) {
  return (
    Array.isArray(queryKey) &&
    queryKey[0] === exerciseQueryKeys.all[0] &&
    queryKey.includes(exerciseId)
  )
}

function invalidateLists(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: exerciseQueryKeys.lists() })
}

function invalidateDetailAndList(queryClient: QueryClient, exerciseId: string) {
  void queryClient.invalidateQueries({ queryKey: exerciseQueryKeys.detail(exerciseId) })
  invalidateLists(queryClient)
}

function invalidateSubmitPreview(queryClient: QueryClient, exerciseId: string) {
  void queryClient.invalidateQueries({ queryKey: exerciseQueryKeys.submitPreview(exerciseId) })
}

function writeSlotPeriodResult(
  queryClient: QueryClient,
  exerciseId: string,
  result: UpdateSlotPeriodResult,
) {
  queryClient.setQueryData(exerciseQueryKeys.detail(result.exercise.id), result.exercise)
  queryClient.setQueryData(exerciseQueryKeys.volumesSlot(exerciseId), result.volumes)
  forgetSlotSimulation(queryClient, exerciseId)
  invalidateSubmitPreview(queryClient, exerciseId)
}

function writeSlotImportResult(
  queryClient: QueryClient,
  exerciseId: string,
  result: SlotImportResult,
) {
  queryClient.setQueryData(exerciseQueryKeys.volumesSlot(exerciseId), result.volumes)
  invalidateDetailAndList(queryClient, exerciseId)
  forgetSlotSimulation(queryClient, exerciseId)
  invalidateSubmitPreview(queryClient, exerciseId)
}

function invalidateSupportDerived(queryClient: QueryClient, exerciseId: string) {
  void queryClient.invalidateQueries({ queryKey: exerciseQueryKeys.support(exerciseId) })
  invalidateDetailAndList(queryClient, exerciseId)
  invalidateSubmitPreview(queryClient, exerciseId)
}

function writeCommittedSimulation(
  queryClient: QueryClient,
  exerciseId: string,
  scenarioId: string,
  results: CommitScenarioResults | null | undefined,
) {
  if (results == null) {
    queryClient.removeQueries({ queryKey: exerciseQueryKeys.simPrefix(exerciseId, scenarioId) })
    return
  }
  queryClient.setQueryData(exerciseQueryKeys.sim(exerciseId, scenarioId, 'monthly'), results.monthly)
  queryClient.setQueryData(exerciseQueryKeys.sim(exerciseId, scenarioId, 'daily'), results.daily)
  queryClient.setQueryData(
    exerciseQueryKeys.sim(exerciseId, scenarioId, 'forecast', 'MONTHLY'),
    results.forecast.monthly,
  )
  queryClient.setQueryData(
    exerciseQueryKeys.sim(exerciseId, scenarioId, 'forecast', 'DAILY'),
    results.forecast.daily,
  )
  queryClient.setQueryData(
    exerciseQueryKeys.sim(exerciseId, scenarioId, 'slot'),
    results.slot ?? null,
  )
}

function invalidateScenarioMeta(queryClient: QueryClient, exerciseId: string) {
  void queryClient.invalidateQueries({ queryKey: exerciseQueryKeys.scenarios(exerciseId) })
  invalidateDetailAndList(queryClient, exerciseId)
}

function invalidateAfterDecision(queryClient: QueryClient, exerciseId: string) {
  invalidateDetailAndList(queryClient, exerciseId)
  void queryClient.invalidateQueries({ queryKey: exerciseQueryKeys.submittedDetails(exerciseId) })
  void queryClient.invalidateQueries({ queryKey: exerciseQueryKeys.submitPreview(exerciseId) })
  void queryClient.invalidateQueries({ queryKey: approvalQueryKeys.queues() })
  void queryClient.invalidateQueries({ queryKey: governanceQueryKeys.all })
}

function clearedScope(notices: string[] | null | undefined): ResultClearScope | null {
  for (const notice of notices ?? []) {
    const scope = scopeFromClearNotice(notice)
    if (scope) return scope
  }
  return null
}

function matchesSimTarget(
  queryKey: readonly unknown[],
  exerciseId: string,
  target: SimForgetTarget,
) {
  if (!exerciseQueryKeys.isSimKind(queryKey, exerciseId, target.kind)) return false
  if (target.kind !== 'forecast') return true
  return queryKey[5] === target.level
}

function forgetSimulationResults(queryClient: QueryClient, exerciseId: string) {
  const filters = { queryKey: exerciseQueryKeys.simPrefix(exerciseId) }
  void queryClient.cancelQueries(filters)
  queryClient.setQueriesData(filters, () => null)
}

function forgetClearedResults(
  queryClient: QueryClient,
  exerciseId: string,
  scope: ResultClearScope,
) {
  if (scope === 'ALL') {
    forgetSimulationResults(queryClient, exerciseId)
    return
  }
  for (const target of forgetTargets(scope)) {
    const filters = {
      predicate: (query: { queryKey: readonly unknown[] }) =>
        matchesSimTarget(query.queryKey, exerciseId, target),
    }
    void queryClient.cancelQueries(filters)
    queryClient.setQueriesData(filters, () => null)
  }
}

function forgetSlotSimulation(queryClient: QueryClient, exerciseId: string) {
  forgetClearedResults(queryClient, exerciseId, 'SLOT')
}

function applyPeriodMutation(
  queryClient: QueryClient,
  result: { exercise: Exercise; notices?: string[] | null },
) {
  const exerciseId = result.exercise.id
  queryClient.setQueryData(exerciseQueryKeys.detail(exerciseId), result.exercise)
  const scope = clearedScope(result.notices)
  if (scope) forgetClearedResults(queryClient, exerciseId, scope)
  void queryClient.invalidateQueries({
    queryKey: exerciseQueryKeys.committedResults(exerciseId),
  })
  invalidateAfterPeriodsChange(queryClient, exerciseId)
}

function invalidateAfterPeriodsChange(queryClient: QueryClient, exerciseId: string) {
  invalidateLists(queryClient)
  void queryClient.invalidateQueries({ queryKey: exerciseQueryKeys.calendar(exerciseId) })
  void queryClient.invalidateQueries({ queryKey: exerciseQueryKeys.volumesMonthly(exerciseId) })
  void queryClient.invalidateQueries({ queryKey: exerciseQueryKeys.volumesDaily(exerciseId) })
  void queryClient.invalidateQueries({ queryKey: exerciseQueryKeys.volumesSlot(exerciseId) })
  void queryClient.invalidateQueries({ queryKey: exerciseQueryKeys.teamSetup(exerciseId) })
  void queryClient.invalidateQueries({ queryKey: exerciseQueryKeys.support(exerciseId) })
  void queryClient.invalidateQueries({ queryKey: exerciseQueryKeys.cycleTimeActive(exerciseId) })
  void queryClient.invalidateQueries({ queryKey: exerciseQueryKeys.cycleTimeChart(exerciseId) })
  void queryClient.invalidateQueries({ queryKey: exerciseQueryKeys.tmsSessionsPrefix(exerciseId) })
  void queryClient.invalidateQueries({ queryKey: exerciseQueryKeys.simPrefix(exerciseId) })
  invalidateSubmitPreview(queryClient, exerciseId)
}

export function useExerciseMutations() {
  const queryClient = useQueryClient()

  const create = useMutation({
    mutationFn: (input: CreateExerciseInput) => exerciseApi.create(input),
    onSuccess: () => invalidateLists(queryClient),
  })

  const updatePeriods = useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateExercisePeriodsInput }) =>
      exerciseApi.updatePeriods(id, body),
    onSuccess: (result) => {
      applyPeriodMutation(queryClient, result)
    },
  })

  const refreshToolkit = useMutation({
    mutationFn: (id: string) => exerciseApi.refreshToolkit(id),
    onSuccess: (result) => {
      applyPeriodMutation(queryClient, result)
    },
  })

  const updateTmsPeriod = useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateTmsPeriodInput }) =>
      exerciseApi.updateTmsPeriod(id, body),
    onSuccess: (result) => {
      applyPeriodMutation(queryClient, result)
    },
  })

  const clearTmsPeriod = useMutation({
    mutationFn: (id: string) => exerciseApi.clearTmsPeriod(id),
    onSuccess: (result) => {
      applyPeriodMutation(queryClient, result)
    },
  })

  const remove = useMutation({
    mutationFn: (id: string) => exerciseApi.delete(id),
    onSuccess: (_data, id) => {
      void queryClient.cancelQueries({
        predicate: (query) => isExerciseScopedQuery(query.queryKey, id),
      })
      invalidateLists(queryClient)
    },
  })

  const clearCommittedResults = useMutation({
    mutationFn: ({ id, scope }: { id: string; scope: ResultClearScope }) =>
      exerciseApi.clearCommittedResults(id, scope),
    onSuccess: (_status, { id, scope }) => {
      forgetClearedResults(queryClient, id, scope)
      void queryClient.invalidateQueries({
        queryKey: exerciseQueryKeys.committedResults(id),
      })
      invalidateSubmitPreview(queryClient, id)
    },
  })

  const submit = useMutation({
    mutationFn: ({
      id,
      body,
      idempotencyKey,
    }: {
      id: string
      body?: SubmitRequest
      idempotencyKey?: string
    }) => exerciseApi.submit(id, body, idempotencyKey),
    onSuccess: (_data, { id }) => invalidateAfterDecision(queryClient, id),
  })

  return {
    create,
    updatePeriods,
    refreshToolkit,
    updateTmsPeriod,
    clearTmsPeriod,
    remove,
    clearCommittedResults,
    submit,
  }
}

export function useExerciseAssociatedDataMutations() {
  const queryClient = useQueryClient()

  const putTeamSetup = useMutation({
    mutationFn: ({ exerciseId, body }: { exerciseId: string; body: TeamSetupRequest }) =>
      exerciseApi.putTeamSetup(exerciseId, body),
    onSuccess: (setup: TeamSetup, { exerciseId }) => {
      queryClient.setQueryData(exerciseQueryKeys.teamSetup(exerciseId), setup)
      invalidateSupportDerived(queryClient, exerciseId)
    },
  })

  const createSupport = useMutation({
    mutationFn: ({ exerciseId, body }: { exerciseId: string; body: SupportItemRequest }) =>
      exerciseApi.createSupport(exerciseId, body),
    onSuccess: (_data, { exerciseId }) => invalidateSupportDerived(queryClient, exerciseId),
  })

  const updateSupport = useMutation({
    mutationFn: ({
      exerciseId,
      itemId,
      body,
    }: {
      exerciseId: string
      itemId: string
      body: SupportItemRequest
    }) => exerciseApi.updateSupport(exerciseId, itemId, body),
    onSuccess: (_data, { exerciseId }) => invalidateSupportDerived(queryClient, exerciseId),
  })

  const deleteSupport = useMutation({
    mutationFn: ({ exerciseId, itemId }: { exerciseId: string; itemId: string }) =>
      exerciseApi.deleteSupport(exerciseId, itemId),
    onSuccess: (_data, { exerciseId }) => invalidateSupportDerived(queryClient, exerciseId),
  })

  const importSupport = useMutation({
    mutationFn: ({ exerciseId, file }: { exerciseId: string; file: File }) =>
      exerciseApi.importSupport(exerciseId, file),
    onSuccess: (_data, { exerciseId }) => invalidateSupportDerived(queryClient, exerciseId),
  })

  const putCalendar = useMutation({
    mutationFn: ({ exerciseId, body }: { exerciseId: string; body: CalendarRequest }) =>
      exerciseApi.putCalendar(exerciseId, body),
    onSuccess: (calendar: CalendarView, { exerciseId }) => {
      queryClient.setQueryData(exerciseQueryKeys.calendar(exerciseId), calendar)
      void queryClient.invalidateQueries({ queryKey: exerciseQueryKeys.teamSetup(exerciseId) })
      invalidateSupportDerived(queryClient, exerciseId)
    },
  })

  const importCalendar = useMutation({
    mutationFn: ({ exerciseId, file }: { exerciseId: string; file: File }) =>
      exerciseApi.importCalendar(exerciseId, file),
    onSuccess: (calendar: CalendarView, { exerciseId }) => {
      queryClient.setQueryData(exerciseQueryKeys.calendar(exerciseId), calendar)
      void queryClient.invalidateQueries({ queryKey: exerciseQueryKeys.teamSetup(exerciseId) })
      invalidateSupportDerived(queryClient, exerciseId)
    },
  })

  const putMonthlyVolumes = useMutation({
    mutationFn: ({ exerciseId, body }: { exerciseId: string; body: MonthlyVolumeRequest[] }) =>
      exerciseApi.putMonthlyVolumes(exerciseId, body),
    onSuccess: (rows: MonthlyVolume[], { exerciseId }) => {
      queryClient.setQueryData(exerciseQueryKeys.volumesMonthly(exerciseId), rows)
      invalidateSubmitPreview(queryClient, exerciseId)
    },
  })

  const putDailyVolumes = useMutation({
    mutationFn: ({ exerciseId, body }: { exerciseId: string; body: DailyVolumeRequest[] }) =>
      exerciseApi.putDailyVolumes(exerciseId, body),
    onSuccess: (rows: DailyVolume[], { exerciseId }) => {
      queryClient.setQueryData(exerciseQueryKeys.volumesDaily(exerciseId), rows)
      void queryClient.invalidateQueries({ queryKey: exerciseQueryKeys.cycleTimeActive(exerciseId) })
      invalidateSubmitPreview(queryClient, exerciseId)
    },
  })

  const putSlotVolumes = useMutation({
    mutationFn: ({ exerciseId, body }: { exerciseId: string; body: SlotVolumeRequest[] }) =>
      exerciseApi.putSlotVolumes(exerciseId, body),
    onSuccess: (rows: SlotVolume[], { exerciseId }) => {
      queryClient.setQueryData(exerciseQueryKeys.volumesSlot(exerciseId), rows)
      invalidateSubmitPreview(queryClient, exerciseId)
    },
  })

  const updateSlotPeriod = useMutation({
    mutationFn: ({
      exerciseId,
      body,
    }: {
      exerciseId: string
      body: UpdateSlotPeriodInput
    }) => exerciseApi.updateSlotPeriod(exerciseId, body),
    onSuccess: (result, { exerciseId }) => {
      writeSlotPeriodResult(queryClient, exerciseId, result)
    },
  })

  const clearSlotPeriod = useMutation({
    mutationFn: (exerciseId: string) => exerciseApi.clearSlotPeriod(exerciseId),
    onSuccess: (result, exerciseId) => {
      writeSlotPeriodResult(queryClient, exerciseId, result)
    },
  })

  const previewMonthlyImport = useMutation({
    mutationFn: ({ exerciseId, file }: { exerciseId: string; file: File }) =>
      exerciseApi.previewMonthlyImport(exerciseId, file),
  })

  const importMonthlyVolumes = useMutation({
    mutationFn: ({ exerciseId, file }: { exerciseId: string; file: File }) =>
      exerciseApi.importMonthlyVolumes(exerciseId, file),
    onSuccess: (rows: MonthlyVolume[], { exerciseId }) => {
      queryClient.setQueryData(exerciseQueryKeys.volumesMonthly(exerciseId), rows)
      invalidateSubmitPreview(queryClient, exerciseId)
    },
  })

  const previewDailyImport = useMutation({
    mutationFn: ({ exerciseId, file }: { exerciseId: string; file: File }) =>
      exerciseApi.previewDailyImport(exerciseId, file),
  })

  const importDailyVolumes = useMutation({
    mutationFn: ({ exerciseId, file }: { exerciseId: string; file: File }) =>
      exerciseApi.importDailyVolumes(exerciseId, file),
    onSuccess: (rows: DailyVolume[], { exerciseId }) => {
      queryClient.setQueryData(exerciseQueryKeys.volumesDaily(exerciseId), rows)
      void queryClient.invalidateQueries({ queryKey: exerciseQueryKeys.cycleTimeActive(exerciseId) })
      invalidateSubmitPreview(queryClient, exerciseId)
    },
  })

  const previewSlotImport = useMutation({
    mutationFn: ({ exerciseId, file }: { exerciseId: string; file: File }) =>
      exerciseApi.previewSlotImport(exerciseId, file),
  })

  const importSlotVolumes = useMutation({
    mutationFn: ({ exerciseId, file }: { exerciseId: string; file: File }) =>
      exerciseApi.importSlotVolumes(exerciseId, file),
    onSuccess: (result: SlotImportResult, { exerciseId }) => {
      writeSlotImportResult(queryClient, exerciseId, result)
    },
  })

  const createManualCycleTime = useMutation({
    mutationFn: ({ exerciseId, body }: { exerciseId: string; body: ManualBaselineRequest }) =>
      exerciseApi.createManualCycleTime(exerciseId, body),
    onSuccess: (baseline: CycleTimeBaseline, { exerciseId }) => {
      queryClient.setQueryData(exerciseQueryKeys.cycleTimeActive(exerciseId), baseline)
      void queryClient.invalidateQueries({ queryKey: exerciseQueryKeys.cycleTimeChart(exerciseId) })
      void queryClient.invalidateQueries({ queryKey: exerciseQueryKeys.teamSetup(exerciseId) })
      invalidateSubmitPreview(queryClient, exerciseId)
    },
  })

  const uploadCycleTimeSupportFile = useMutation({
    mutationFn: ({ exerciseId, file }: { exerciseId: string; file: File }) =>
      exerciseApi.uploadCycleTimeSupportFile(exerciseId, file),
  })

  const patchTmsSession = useMutation({
    mutationFn: ({
      exerciseId,
      sessionNo,
      included,
    }: {
      exerciseId: string
      sessionNo: string
      included: boolean
    }) => exerciseApi.patchExerciseTmsSession(exerciseId, sessionNo, included),
    onSuccess: (result, { exerciseId }) => {
      if (result.baseline) {
        queryClient.setQueryData(exerciseQueryKeys.cycleTimeActive(exerciseId), result.baseline)
      }
      void queryClient.invalidateQueries({
        queryKey: exerciseQueryKeys.tmsSessionsPrefix(exerciseId),
      })
      void queryClient.invalidateQueries({ queryKey: exerciseQueryKeys.cycleTimeChart(exerciseId) })
      void queryClient.invalidateQueries({ queryKey: exerciseQueryKeys.teamSetup(exerciseId) })
      void queryClient.invalidateQueries({ queryKey: exerciseQueryKeys.cycleTimeActive(exerciseId) })
      invalidateSubmitPreview(queryClient, exerciseId)
    },
  })

  return {
    putTeamSetup,
    createSupport,
    updateSupport,
    deleteSupport,
    importSupport,
    putCalendar,
    importCalendar,
    putMonthlyVolumes,
    putDailyVolumes,
    putSlotVolumes,
    updateSlotPeriod,
    clearSlotPeriod,
    createManualCycleTime,
    uploadCycleTimeSupportFile,
    patchTmsSession,
    importMonthlyVolumes,
    importDailyVolumes,
    previewMonthlyImport,
    previewDailyImport,
    previewSlotImport,
    importSlotVolumes,
  }
}

export function useScenarioMutations() {
  const queryClient = useQueryClient()

  const createScenario = useMutation({
    mutationFn: ({
      exerciseId,
      body,
    }: {
      exerciseId: string
      body: CreateScenarioRequest
    }) => exerciseApi.createScenario(exerciseId, body),
    onSuccess: (scenario, { exerciseId }) => {
      queryClient.setQueryData(exerciseQueryKeys.scenario(exerciseId, scenario.id), scenario)
      invalidateScenarioMeta(queryClient, exerciseId)
    },
  })

  const updateScenarioIdentity = useMutation({
    mutationFn: ({
      exerciseId,
      scenarioId,
      body,
    }: {
      exerciseId: string
      scenarioId: string
      body: UpdateScenarioIdentityRequest
    }) => exerciseApi.updateScenarioIdentity(exerciseId, scenarioId, body),
    onSuccess: (scenario, { exerciseId, scenarioId }) => {
      queryClient.setQueryData(exerciseQueryKeys.scenario(exerciseId, scenarioId), scenario)
      invalidateScenarioMeta(queryClient, exerciseId)
    },
  })

  const commitScenario = useMutation({
    mutationFn: ({
      exerciseId,
      scenarioId,
      body,
    }: {
      exerciseId: string
      scenarioId: string
      body: CommitScenarioRequest
    }) => exerciseApi.commitScenario(exerciseId, scenarioId, body),
    onSuccess: (scenario, { exerciseId, scenarioId, body }) => {
      queryClient.setQueryData(exerciseQueryKeys.scenario(exerciseId, scenarioId), scenario)
      writeCommittedSimulation(queryClient, exerciseId, scenarioId, body.results)
      void queryClient.invalidateQueries({
        queryKey: exerciseQueryKeys.committedResults(exerciseId),
      })
      invalidateScenarioMeta(queryClient, exerciseId)
    },
  })

  const deleteScenario = useMutation({
    mutationFn: ({ exerciseId, scenarioId }: { exerciseId: string; scenarioId: string }) =>
      exerciseApi.deleteScenario(exerciseId, scenarioId),
    onSuccess: (_data, { exerciseId, scenarioId }) => {
      void queryClient.cancelQueries({
        queryKey: exerciseQueryKeys.scenario(exerciseId, scenarioId),
      })
      queryClient.removeQueries({
        queryKey: exerciseQueryKeys.scenario(exerciseId, scenarioId),
      })
      queryClient.removeQueries({
        queryKey: exerciseQueryKeys.simPrefix(exerciseId, scenarioId),
      })
      queryClient.setQueryData<Scenario[]>(exerciseQueryKeys.scenarios(exerciseId), (current) =>
        current?.filter((item) => item.id !== scenarioId),
      )
      queryClient.setQueryData<Exercise>(exerciseQueryKeys.detail(exerciseId), (current) => {
        if (!current || current.officialScenarioId !== scenarioId) return current
        return { ...current, officialScenarioId: null }
      })
      void queryClient.invalidateQueries({
        queryKey: exerciseQueryKeys.committedResults(exerciseId),
      })
      invalidateScenarioMeta(queryClient, exerciseId)
    },
  })

  const markOfficial = useMutation({
    mutationFn: ({ exerciseId, scenarioId }: { exerciseId: string; scenarioId: string }) =>
      exerciseApi.markOfficial(exerciseId, scenarioId),
    onSuccess: (scenario, { exerciseId, scenarioId }) => {
      queryClient.setQueryData(exerciseQueryKeys.scenario(exerciseId, scenarioId), scenario)
      void queryClient.invalidateQueries({
        queryKey: exerciseQueryKeys.scenarioPrefix(exerciseId),
      })
      invalidateScenarioMeta(queryClient, exerciseId)
    },
  })

  const previewSizing = useMutation({
    mutationFn: ({
      exerciseId,
      scenarioId,
      rightSizingHc,
    }: {
      exerciseId: string
      scenarioId: string
      rightSizingHc: number
    }) => exerciseApi.previewSizing(exerciseId, scenarioId, rightSizingHc),
  })

  const runSlotSimulation = useMutation({
    mutationFn: ({
      exerciseId,
      scenarioId,
      shifts,
    }: {
      exerciseId: string
      scenarioId: string
      shifts: ShiftRequest[]
    }) => exerciseApi.runSlotSimulation(exerciseId, scenarioId, shifts),
  })

  return {
    createScenario,
    updateScenarioIdentity,
    commitScenario,
    deleteScenario,
    markOfficial,
    previewSizing,
    runSlotSimulation,
  }
}
