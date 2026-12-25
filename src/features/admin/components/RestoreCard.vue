<script setup lang="ts">
import { computed, ref } from 'vue'
import { useQueryClient } from '@tanstack/vue-query'
import { TriangleAlert } from '@lucide/vue'

import { ApiError } from '@/api/client'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import TableTextLink from '@/components/TableTextLink.vue'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatInstant } from '@/lib/datetime'
import { fieldErrors } from '@/lib/fieldErrors'

import { databaseApi } from '../api'
import { databaseOverviewKey } from '../queries'
import { reloadPage } from '../reload'
import {
  backupContentLabel,
  RESTORE_STEPS,
  restoreStepState,
  type BackupInspection,
  type DatabaseOverview,
  type RestoreRun,
} from '../types'

const props = defineProps<{ overview: DatabaseOverview }>()

const queryClient = useQueryClient()
const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone

const fileInput = ref<HTMLInputElement | null>(null)
const file = ref<File | null>(null)
const inspection = ref<BackupInspection | null>(null)
const checking = ref(false)
const fileError = ref('')
/** The check itself failed, which says nothing about the file. */
const checkFailed = ref(false)

const dialog = ref<'restore' | 'undo' | null>(null)
const typed = ref('')
const typedError = ref('')
const pending = ref(false)
const actionError = ref('')

const environment = computed(() => props.overview.environment)
const latest = computed(() => props.overview.latest)
const running = computed(() => (latest.value?.state === 'RUNNING' ? latest.value : null))
const undoable = computed(() => props.overview.undoable)
const failed = computed(() => (latest.value?.state === 'FAILED' ? latest.value : null))
const problem = computed(() => fileError.value || inspection.value?.problem || '')
const restorable = computed(() => (problem.value ? null : inspection.value))
const versionText = computed(() => {
  const value = restorable.value
  if (!value) return ''
  return value.version === value.currentVersion
    ? `V${value.version}`
    : `V${value.version}, upgrades to V${value.currentVersion}`
})
const history = computed(() => {
  const run = latest.value
  if (!run || run.state !== 'COMPLETED' || undoable.value) return ''
  return run.action === 'UNDO' ? `Last restore undone ${when(run)}` : `Last restored ${when(run)}`
})
const dialogOpen = computed({
  get: () => dialog.value !== null,
  set: (open) => {
    if (!open) dialog.value = null
  },
})

function when(run: RestoreRun) {
  return `on ${formatInstant(run.finishedAt ?? run.startedAt, timeZone)} by ${run.actorName || run.actorCcgid}`
}

function message(error: unknown) {
  // A proxy in front of the API answers 413 itself, without a problem code.
  if (error instanceof ApiError && error.status === 413 && !error.code) {
    return 'The file is larger than the upload limit of the web server. Ask the administrator to raise it.'
  }
  return error instanceof Error ? error.message : 'The request could not be completed.'
}

function clearFile() {
  file.value = null
  inspection.value = null
  fileError.value = ''
  checkFailed.value = false
  actionError.value = ''
}

async function onFile(event: Event) {
  const input = event.target as HTMLInputElement
  const chosen = input.files?.[0]
  // Choosing the same file again must raise another change event.
  input.value = ''
  if (!chosen) return
  clearFile()
  file.value = chosen
  checking.value = true
  try {
    inspection.value = await databaseApi.inspect(chosen)
  } catch (error) {
    fileError.value = message(error)
    checkFailed.value = !(error instanceof ApiError && error.code?.startsWith('backup-'))
  } finally {
    checking.value = false
  }
}

function ask(action: 'restore' | 'undo') {
  typed.value = ''
  typedError.value = ''
  actionError.value = ''
  dialog.value = action
}

async function confirm() {
  if (typed.value.trim() !== environment.value) {
    typedError.value = `Type ${environment.value} to continue.`
    return
  }
  pending.value = true
  try {
    if (dialog.value === 'undo') {
      await databaseApi.undo(environment.value)
      reloadPage()
    } else if (file.value) {
      const run = await databaseApi.restore(file.value, environment.value)
      clearFile()
      queryClient.setQueryData<DatabaseOverview>(
        databaseOverviewKey,
        (current) => current && { ...current, latest: run },
      )
    }
  } catch (error) {
    actionError.value = message(error)
    void queryClient.invalidateQueries({ queryKey: databaseOverviewKey })
  } finally {
    pending.value = false
    dialog.value = null
  }
}
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>Restore</CardTitle>
      <CardDescription>
        Replaces all data in {{ environment }} with the data in a backup file.
      </CardDescription>
    </CardHeader>

    <CardContent v-if="running" class="grid gap-4">
      <Alert variant="warning">
        <TriangleAlert />
        <AlertTitle>{{ running.action === 'UNDO' ? 'Undo in progress' : 'Restore in progress' }}</AlertTitle>
        <AlertDescription>
          Changes and SharePoint sync are paused. You can leave this page.
        </AlertDescription>
      </Alert>
      <ol v-if="running.action === 'RESTORE'" class="divide-y">
        <li
          v-for="step in RESTORE_STEPS"
          :key="step.value"
          class="flex justify-between gap-3 py-2"
          :aria-current="step.value === running.step ? 'step' : undefined"
        >
          <span>{{ step.label }}</span>
          <span
            class="tabular-nums"
            :class="step.value === running.step ? 'font-medium' : 'text-muted-foreground'"
          >
            {{ restoreStepState(running, step.value) }}
          </span>
        </li>
      </ol>
    </CardContent>

    <CardContent v-else class="grid gap-4">
      <Alert v-if="actionError" variant="destructive">
        <TriangleAlert />
        <AlertTitle>The request failed</AlertTitle>
        <AlertDescription>{{ actionError }}</AlertDescription>
      </Alert>
      <Alert v-else-if="failed && !file" variant="destructive">
        <TriangleAlert />
        <AlertTitle>
          The last {{ failed.action === 'UNDO' ? 'undo' : 'restore' }} failed, started
          {{ formatInstant(failed.startedAt, timeZone) }}
        </AlertTitle>
        <AlertDescription>{{ failed.error }}</AlertDescription>
      </Alert>
      <Alert v-if="undoable && !file" variant="warning">
        <TriangleAlert />
        <AlertTitle>Restored {{ when(undoable) }}</AlertTitle>
        <AlertDescription>
          The data from before this restore is kept until the next restore or application upgrade.
        </AlertDescription>
        <AlertAction>
          <Button variant="outline" @click="ask('undo')">Undo restore</Button>
        </AlertAction>
      </Alert>

      <input
        ref="fileInput"
        type="file"
        accept=".gz,.sql"
        class="hidden"
        aria-label="Backup file"
        @change="onFile"
      />
      <div v-if="file" class="flex flex-wrap items-center gap-3">
        <span class="min-w-0 break-all">{{ file.name }}</span>
        <span v-if="checking" role="status" class="text-muted-foreground">Checking…</span>
        <TableTextLink v-else @click="clearFile">Remove</TableTextLink>
      </div>
      <div v-else class="flex flex-wrap items-center gap-3">
        <Button variant="outline" @click="fileInput?.click()">Choose file</Button>
        <span class="text-muted-foreground">.sql.gz file downloaded from this page</span>
      </div>
      <p v-if="history && !file" class="text-muted-foreground">{{ history }}</p>

      <Alert v-if="problem" variant="destructive">
        <TriangleAlert />
        <AlertTitle>
          {{ checkFailed ? 'The file could not be checked' : 'This backup cannot be restored' }}
        </AlertTitle>
        <AlertDescription>{{ problem }}</AlertDescription>
      </Alert>

      <template v-if="restorable">
        <Alert v-if="restorable.otherEnvironment" variant="warning">
          <TriangleAlert />
          <AlertTitle>
            This backup is from {{ restorable.environment }}, not {{ environment }}
          </AlertTitle>
          <AlertDescription>
            People, business roles and work in {{ environment }} will be replaced with those from
            {{ restorable.environment }}. The file contains real names and CCGIDs.
          </AlertDescription>
        </Alert>
        <dl class="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <dt class="text-xs text-muted-foreground">Source</dt>
            <dd class="font-medium">{{ restorable.environment }}</dd>
          </div>
          <div>
            <dt class="text-xs text-muted-foreground">Created</dt>
            <dd class="font-medium">{{ formatInstant(restorable.createdAt, timeZone) }}</dd>
          </div>
          <div>
            <dt class="text-xs text-muted-foreground">Content</dt>
            <dd class="font-medium">{{ backupContentLabel(restorable.kind) }}</dd>
          </div>
          <div>
            <dt class="text-xs text-muted-foreground">Version</dt>
            <dd class="font-medium">{{ versionText }}</dd>
          </div>
        </dl>
        <div class="min-w-0 overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Records</TableHead>
                <TableHead class="text-right">{{ environment }} now</TableHead>
                <TableHead class="text-right">In backup</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow v-for="row in restorable.counts" :key="row.label">
                <TableCell>{{ row.label }}</TableCell>
                <TableCell class="text-right tabular-nums">
                  {{ row.current.toLocaleString('en-US') }}
                </TableCell>
                <TableCell class="text-right tabular-nums">
                  {{ row.backup?.toLocaleString('en-US') ?? '—' }}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
        <div class="flex justify-end">
          <Button variant="destructive" @click="ask('restore')">Restore database</Button>
        </div>
      </template>
    </CardContent>
  </Card>

  <ConfirmDialog
    v-model:open="dialogOpen"
    :title="dialog === 'undo' ? `Undo the restore of ${environment}?` : `Restore ${environment} from this backup?`"
    :description="dialog === 'undo' ? 'Puts back the data from before the restore.' : file?.name"
    :confirm-label="dialog === 'undo' ? 'Undo restore' : 'Restore'"
    :pending="pending"
    @confirm="confirm"
  >
    <Alert variant="warning">
      <TriangleAlert />
      <AlertDescription>
        {{
          dialog === 'undo'
            ? `Everything saved in ${environment} since the restore will be lost, and everyone will be signed out.`
            : `All current data in ${environment} will be replaced, and everyone will be signed out.`
        }}
      </AlertDescription>
    </Alert>
    <Field class="text-left" :data-invalid="Boolean(typedError) || undefined">
      <FieldLabel for="database-confirm">Type {{ environment }} to confirm</FieldLabel>
      <Input
        id="database-confirm"
        v-model="typed"
        autocomplete="off"
        :disabled="pending"
        :aria-invalid="Boolean(typedError) || undefined"
        @update:model-value="typedError = ''"
        @keydown.enter.prevent="confirm"
      />
      <FieldError :errors="fieldErrors(typedError)" />
    </Field>
  </ConfirmDialog>
</template>
