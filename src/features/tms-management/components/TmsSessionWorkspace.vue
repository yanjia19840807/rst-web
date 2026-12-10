<script setup lang="ts">
import { TriangleAlert } from '@lucide/vue'
import { useQueryClient } from '@tanstack/vue-query'
import { computed, ref, watch } from 'vue'
import { toTypedSchema } from '@vee-validate/zod'
import { storeToRefs } from 'pinia'
import { useForm } from 'vee-validate'
import { toast } from 'vue-sonner'

import { apiRequest } from '@/api/client'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

import { consumeSessionExpiredRecovery } from '@/auth/sso'

import { tmsApi } from '../api'
import { useTmsSessionMutations } from '../api/mutations'
import {
  tmsQueryKeys,
  useCurrentSessionQuery,
  useTmsSummaryQuery,
  useToolkitsQuery,
} from '../api/queries'
import { formatDuration, useTmsTimer } from '../composables/useTmsTimer'
import { createSessionSchema, type SessionFormValues } from '../schemas/session'
import { isActiveSessionConflict, recoverRunningSession, sessionNoFromConflict } from '../sessionRecovery'
import { useTmsSessionStore } from '../stores/session'
import type { PausedSessionMatch, TmsSession } from '../types'
import CurrentSessionForm from './CurrentSessionForm.vue'
import RunningSessionRecoveryDialog from './RunningSessionRecoveryDialog.vue'
import AllSessionsDialog from './AllSessionsDialog.vue'
import AllToolkitsDialog from './AllToolkitsDialog.vue'
import PausedMatchDialog from './PausedMatchDialog.vue'
import PausedSessionsDialog from './PausedSessionsDialog.vue'
import SessionTimer from './SessionTimer.vue'

const queryClient = useQueryClient()
const toolkitsQuery = useToolkitsQuery()
const summaryQuery = useTmsSummaryQuery()
const currentQuery = useCurrentSessionQuery()
const mutations = useTmsSessionMutations()
const sessionStore = useTmsSessionStore()
const { currentSession } = storeToRefs(sessionStore)
const { formattedElapsed } = useTmsTimer(currentSession)

const defaultFormValues = (): SessionFormValues => ({
  toolkitId: '',
  subtaskId: '',
  processedVolume: 1,
  reference: '',
  remarks: '',
})

const subtaskRequired = ref(false)

const { defineField, errors, handleSubmit, setFieldValue, resetForm } = useForm<SessionFormValues>(
  {
    validationSchema: computed(() => toTypedSchema(createSessionSchema(subtaskRequired.value))),
    initialValues: {
      toolkitId: '',
      subtaskId: '',
      processedVolume: 1,
      reference: '',
      remarks: '',
    },
  },
)

function resetSessionForm(keepToolkitId?: string, keepSubtaskId?: string) {
  const toolkit =
    keepToolkitId &&
    toolkitsQuery.data.value?.some((item) => item.id === keepToolkitId && item.enabled !== false)
      ? keepToolkitId
      : ''
  const subtask =
    toolkit &&
    keepSubtaskId &&
    toolkitsQuery.data.value
      ?.find((item) => item.id === toolkit)
      ?.subtasks.some((item) => !item.isDeleted && item.enabled !== false && item.id === keepSubtaskId)
      ? keepSubtaskId
      : ''
  resetForm({
    values: {
      ...defaultFormValues(),
      toolkitId: toolkit,
      subtaskId: subtask,
    },
  })
}

const [toolkitId] = defineField('toolkitId')
const [subtaskId] = defineField('subtaskId')
const [processedVolume] = defineField('processedVolume')
const [reference] = defineField('reference')
const [remarks] = defineField('remarks')
const pausedDialogOpen = ref(false)
const sessionsDialogOpen = ref(false)
const toolkitsDialogOpen = ref(false)
const matchOpen = ref(false)
const matchPending = ref(false)
const pausedMatch = ref<PausedSessionMatch | null>(null)
const recoveryOpen = ref(false)
const recoverySession = ref<TmsSession | null>(null)
const promptedSessionIds = new Set<string>()
let acceptingOwnSession = false
let arrivalFlagCleared = false

const selectedToolkit = computed(() =>
  toolkitsQuery.data.value?.find((toolkit) => toolkit.id === toolkitId.value),
)

const toolkitLocked = computed(() => currentSession.value?.status === 'running')
const enabledToolkits = computed(
  () => toolkitsQuery.data.value?.filter((toolkit) => toolkit.enabled !== false) ?? [],
)
const hasSelectedToolkit = computed(() => Boolean(selectedToolkit.value))
const noMatchingToolkit = computed(
  () => toolkitsQuery.isSuccess.value && !enabledToolkits.value.length,
)

const checkingMatch = ref(false)
const busy = computed(
  () =>
    checkingMatch.value ||
    matchPending.value ||
    mutations.start.isPending.value ||
    mutations.pause.isPending.value ||
    mutations.resume.isPending.value ||
    mutations.discard.isPending.value ||
    mutations.end.isPending.value,
)

function applySessionForm(session: TmsSession) {
  setFieldValue('toolkitId', session.toolkitId)
  setFieldValue('subtaskId', session.subtaskId ?? '')
  setFieldValue('processedVolume', session.processedVolume ?? 1)
  setFieldValue('reference', session.reference ?? '')
  setFieldValue('remarks', session.remarks ?? '')
}

function showRecovery(session: TmsSession) {
  recoverySession.value = session
  recoveryOpen.value = true
  promptedSessionIds.add(session.id)
}

watch(
  currentQuery.data,
  (session) => {
    if (!arrivalFlagCleared && currentQuery.isSuccess.value) {
      arrivalFlagCleared = true
      consumeSessionExpiredRecovery()
    }
    const running = session?.status === 'running' ? session : null
    sessionStore.setCurrentSession(running)
    if (!running) return
    applySessionForm(running)
    if (acceptingOwnSession) {
      promptedSessionIds.add(running.id)
      return
    }
    if (recoverRunningSession(running.status) === 'prompt' && !promptedSessionIds.has(running.id)) {
      showRecovery(running)
    }
  },
  { immediate: true, flush: 'sync' },
)

watch(
  [toolkitId, () => toolkitsQuery.data.value],
  () => {
    const availableSubtasks =
      selectedToolkit.value?.subtasks.filter((item) => !item.isDeleted && item.enabled !== false) ?? []
    subtaskRequired.value = availableSubtasks.length > 0
    if (currentSession.value) return
    if (toolkitId.value && !selectedToolkit.value) {
      setFieldValue('toolkitId', '')
    }
    if (subtaskId.value && !availableSubtasks.some((item) => item.id === subtaskId.value)) {
      setFieldValue('subtaskId', '')
    }
  },
  { immediate: true },
)

function sessionDetails(values: SessionFormValues) {
  return {
    subtaskId: values.subtaskId?.trim() ? values.subtaskId : null,
    processedVolume: Number(values.processedVolume),
    reference: values.reference,
    remarks: values.remarks,
  }
}

function storedDetails(session: TmsSession) {
  return {
    id: session.id,
    subtaskId: session.subtaskId,
    processedVolume: session.processedVolume ?? 1,
    reference: session.reference ?? '',
    remarks: session.remarks ?? '',
  }
}

async function fetchRunningSession(error: unknown): Promise<TmsSession | null> {
  try {
    const current = await apiRequest<TmsSession | null>('/api/v1/tms/sessions/current')
    if (current?.status === 'running') return current
  } catch {
    // The named session below is the fallback when the current read fails.
  }
  const sessionNo = sessionNoFromConflict(error)
  if (!sessionNo) return null
  try {
    const session = await apiRequest<TmsSession>(
      `/api/v1/tms/sessions/${encodeURIComponent(sessionNo)}`,
    )
    return session?.status === 'running' ? session : null
  } catch {
    return null
  }
}

async function presentConflict(error: unknown): Promise<boolean> {
  if (!isActiveSessionConflict(error)) return false
  const session = await fetchRunningSession(error)
  if (!session) return false
  const alreadyShowing =
    currentQuery.data.value?.status === 'running' && currentQuery.data.value.id === session.id
  queryClient.setQueryData(tmsQueryKeys.current(), session)
  if (alreadyShowing || !recoveryOpen.value) showRecovery(session)
  return true
}

async function rejectUnlessConflict(error: unknown, fallback: string) {
  if (await presentConflict(error)) return
  toast.error(error instanceof Error ? error.message : fallback)
}

async function createSession(values: SessionFormValues) {
  acceptingOwnSession = true
  try {
    const session = await mutations.start.mutateAsync({
      toolkitId: values.toolkitId,
      ...sessionDetails(values),
    })
    sessionStore.setCurrentSession(session)
    toast.success('New session started.')
  } finally {
    acceptingOwnSession = false
  }
}

const startSession = handleSubmit(async (values) => {
  const reference = values.reference.trim()
  checkingMatch.value = true
  let startError: unknown
  try {
    if (reference && values.toolkitId) {
      const match = await tmsApi.pausedMatch(values.toolkitId, reference, values.subtaskId)
      if (match.latest) {
        pausedMatch.value = match
        matchOpen.value = true
        return
      }
    }
    await createSession(values)
  } catch (error) {
    startError = error
  } finally {
    checkingMatch.value = false
  }
  if (startError) await rejectUnlessConflict(startError, 'Could not start the session.')
})

async function confirmResumeMatch() {
  const sessionNo = pausedMatch.value?.latest?.id
  if (!sessionNo) return
  matchPending.value = true
  acceptingOwnSession = true
  let resumeError: unknown
  try {
    const session = await mutations.resume.mutateAsync(sessionNo)
    sessionStore.setCurrentSession(session)
    matchOpen.value = false
    toast.success('Session resumed.')
  } catch (error) {
    resumeError = error
  } finally {
    acceptingOwnSession = false
    matchPending.value = false
  }
  if (resumeError) await rejectUnlessConflict(resumeError, 'Could not resume the session.')
}

const pauseSession = handleSubmit(async (values) => {
  if (!currentSession.value) return
  const pausedToolkitId = currentSession.value.toolkitId
  try {
    await mutations.pause.mutateAsync({
      id: currentSession.value.id,
      ...sessionDetails(values),
    })
    sessionStore.setCurrentSession(null)
    resetSessionForm(pausedToolkitId, values.subtaskId)
    toast.success('Session paused. Start a new session, or resume it from Paused Sessions.')
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Could not pause the session.')
  }
})

async function resumeSession() {
  if (!currentSession.value) return
  acceptingOwnSession = true
  let resumeError: unknown
  try {
    const session = await mutations.resume.mutateAsync(currentSession.value.id)
    sessionStore.setCurrentSession(session)
    toast.success('Session resumed.')
  } catch (error) {
    resumeError = error
  } finally {
    acceptingOwnSession = false
  }
  if (resumeError) await rejectUnlessConflict(resumeError, 'Could not resume the session.')
}

const endSession = handleSubmit(async (values) => {
  if (!currentSession.value) return
  const endedToolkitId = currentSession.value.toolkitId
  try {
    await mutations.end.mutateAsync({
      id: currentSession.value.id,
      ...sessionDetails(values),
    })
    sessionStore.setCurrentSession(null)
    resetSessionForm(endedToolkitId, values.subtaskId)
    toast.success('Session ended and saved to the TMS list.')
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Could not end the session.')
  }
})

const recoveryElapsed = computed(() => {
  const session = recoverySession.value
  if (session && currentSession.value?.id === session.id) return formattedElapsed.value
  return formatDuration(session?.netDurationSeconds ?? 0)
})

async function settleRecovery(action: 'pause' | 'end') {
  const session = recoverySession.value ?? currentSession.value
  if (!session) return
  recoveryOpen.value = false
  try {
    if (action === 'pause') {
      await mutations.pause.mutateAsync(storedDetails(session))
      toast.success('Session paused. Start a new session, or resume it from Paused Sessions.')
    } else {
      await mutations.end.mutateAsync(storedDetails(session))
      toast.success('Session ended and saved to the TMS list.')
    }
    sessionStore.setCurrentSession(null)
    resetSessionForm(session.toolkitId, session.subtaskId ?? '')
  } catch (error) {
    recoveryOpen.value = true
    toast.error(
      error instanceof Error
        ? error.message
        : action === 'pause'
          ? 'Could not pause the session.'
          : 'Could not end the session.',
    )
  }
}

function pauseFromRecovery() {
  void settleRecovery('pause')
}

function endFromRecovery() {
  void settleRecovery('end')
}

</script>

<template>
  <div class="grid gap-4">
    <Alert v-if="currentQuery.isError.value" variant="destructive">
      <TriangleAlert />
      <AlertTitle>Could not load the current session</AlertTitle>
      <AlertDescription>
        <span>Retry before starting another. A session may still be running.</span>
        <Button class="mt-2" type="button" variant="outline" size="sm" @click="currentQuery.refetch()">
          Retry
        </Button>
      </AlertDescription>
    </Alert>

    <Alert v-if="noMatchingToolkit" variant="warning">
      <TriangleAlert />
      <AlertTitle>No matching Toolkit</AlertTitle>
      <AlertDescription>
        No active Toolkit matches your current ACTIVE Timesheet assignment.
      </AlertDescription>
    </Alert>

    <div class="grid items-stretch gap-4 xl:grid-cols-2">
      <CurrentSessionForm
        v-model:toolkit-id="toolkitId"
        v-model:subtask-id="subtaskId"
        v-model:processed-volume="processedVolume"
        v-model:reference="reference"
        v-model:remarks="remarks"
        :toolkits="toolkitsQuery.data.value ?? []"
        :errors="errors"
        :disabled="!hasSelectedToolkit"
        :toolkit-locked="toolkitLocked"
        :subtask-required="subtaskRequired"
        :paused-count="summaryQuery.data.value?.pausedSessions ?? 0"
        :locked-subtask="
          currentSession?.subtaskId
            ? { id: currentSession.subtaskId, name: currentSession.subtaskName || currentSession.subtaskId }
            : null
        "
        @open-paused="pausedDialogOpen = true"
        @open-sessions="sessionsDialogOpen = true"
        @open-toolkits="toolkitsDialogOpen = true"
      />
      <SessionTimer
        :session="currentSession"
        :elapsed="formattedElapsed"
        :busy="busy"
        :can-start="hasSelectedToolkit"
        :summary="summaryQuery.data.value"
        @start="startSession()"
        @pause="pauseSession"
        @resume="resumeSession"
        @end="endSession"
      />
    </div>

    <AllSessionsDialog v-model:open="sessionsDialogOpen" />

    <AllToolkitsDialog
      v-model:open="toolkitsDialogOpen"
      :toolkits="toolkitsQuery.data.value ?? []"
      :pending="toolkitsQuery.isPending.value"
    />

    <PausedSessionsDialog
      v-model:open="pausedDialogOpen"
      :has-running-session="currentSession?.status === 'running'"
      @blocked="presentConflict"
    />

    <PausedMatchDialog
      v-model:open="matchOpen"
      :session="pausedMatch?.latest ?? null"
      :match-count="pausedMatch?.matchCount ?? 0"
      :pending="matchPending"
      @resume="confirmResumeMatch"
    />

    <RunningSessionRecoveryDialog
      v-model:open="recoveryOpen"
      :session="recoverySession ?? currentSession"
      :elapsed="recoveryElapsed"
      @pause="pauseFromRecovery"
      @end="endFromRecovery"
    />
  </div>
</template>
