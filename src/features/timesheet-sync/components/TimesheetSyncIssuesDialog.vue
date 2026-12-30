<script setup lang="ts">
import { watchDebounced } from '@vueuse/core'
import { computed, ref, watch } from 'vue'
import { toast } from 'vue-sonner'

import ListLoading from '@/components/ListLoading.vue'
import TablePager from '@/components/TablePager.vue'
import TableTextLink from '@/components/TableTextLink.vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { triggerDownload } from '@/features/exercise-management/downloadBlob'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

import { timesheetSyncApi } from '../api'
import { useTimesheetSyncRunQuery } from '../api/queries'
import { issueCodeLabel } from '../issueCodes'
import type {
  TimesheetSyncIssue,
  TimesheetSyncIssueCodeCount,
  TimesheetSyncRunHeader,
} from '../types'

const QUERY_DEBOUNCE_MS = 300

const open = defineModel<boolean>('open', { default: false })

const props = defineProps<{
  runId: string | null
  run?: TimesheetSyncRunHeader | null
}>()

const page = ref(1)
const pageSize = ref(10)
const queryInput = ref('')
const appliedQuery = ref('')
const selectedCode = ref('')
const downloadPending = ref(false)

const issuesQuery = computed(() =>
  open.value && props.runId
    ? {
        id: props.runId,
        page: page.value,
        pageSize: pageSize.value,
        q: appliedQuery.value || undefined,
        code: selectedCode.value || undefined,
      }
    : null,
)

const detailQuery = useTimesheetSyncRunQuery(issuesQuery)

const issues = computed<TimesheetSyncIssue[]>(() => {
  const rows = detailQuery.data.value?.issues.items ?? []
  if (rows.length) return rows
  const header = detailQuery.data.value?.run ?? props.run
  if (
    page.value === 1 &&
    !appliedQuery.value &&
    !selectedCode.value &&
    (header?.errorCode || header?.errorMessage)
  ) {
    return [
      {
        id: `${header.id}-run-error`,
        code: header.errorCode || 'FAILED',
        message: header.errorMessage || failedRunMessage(header.kind),
        empCcgid: null,
        positionId: null,
        pl3Code: null,
        sourceRow: null,
      },
    ]
  }
  return []
})

const total = computed(() => {
  const fromApi = detailQuery.data.value?.issues.total ?? 0
  if (fromApi > 0) return fromApi
  return issues.value.length
})

const queryTotal = computed(() => detailQuery.data.value?.queryTotal ?? total.value)
const summaries = computed<TimesheetSyncIssueCodeCount[]>(
  () => detailQuery.data.value?.summaries ?? [],
)
const hasActiveFilter = computed(() => Boolean(appliedQuery.value || selectedCode.value))
const showToolbar = computed(
  () =>
    !detailQuery.isError.value &&
    Boolean(detailQuery.data.value) &&
    (queryTotal.value > 0 || hasActiveFilter.value),
)
const showChips = computed(() => summaries.value.length > 0 || Boolean(selectedCode.value))
const header = computed(() => detailQuery.data.value?.run ?? props.run ?? null)
const fileName = computed(() => header.value?.sourceFileName || '')
const canDownload = computed(() => Boolean(header.value?.hasSourceFile && header.value?.id))

watchDebounced(
  queryInput,
  (value) => {
    const next = String(value ?? '').trim()
    if (next === appliedQuery.value) return
    appliedQuery.value = next
    page.value = 1
  },
  { debounce: QUERY_DEBOUNCE_MS },
)

function selectCode(code: string) {
  selectedCode.value = !code || selectedCode.value === code ? '' : code
  page.value = 1
}

async function downloadFile() {
  const run = header.value
  if (!run?.id || !run.hasSourceFile || downloadPending.value) return
  downloadPending.value = true
  try {
    const result = await timesheetSyncApi.download(run.id, run.sourceFileName || 'timesheet.xlsx')
    triggerDownload(result.blob, result.filename)
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'File is no longer available.')
  } finally {
    downloadPending.value = false
  }
}

function failedRunMessage(kind: string | null | undefined) {
  if (kind === 'MYHR') return 'MyHR sync failed.'
  if (kind === 'SHARED_KPI') return 'SKPI sync failed.'
  return 'Timesheet sync failed.'
}

function displayIssueMessage(issue: TimesheetSyncIssue) {
  let text = issue.message.trim()
  if (issue.sourceRow != null) {
    text = text.replace(new RegExp(`^Row\\s+${issue.sourceRow}\\s+`, 'i'), '')
    text = text.replace(/^is missing /i, 'Missing ')
    text = text.replace(/^date /, 'Date ')
  }
  return text
}

function resetFilters() {
  queryInput.value = ''
  appliedQuery.value = ''
  selectedCode.value = ''
  page.value = 1
}

watch(
  () => [open.value, props.runId] as const,
  () => {
    resetFilters()
  },
)

watch(
  () => detailQuery.isError.value && open.value,
  (isError) => {
    if (!isError) return
    toast.error(
      detailQuery.error.value instanceof Error
        ? detailQuery.error.value.message
        : 'Could not load run issues.',
    )
  },
)

watch(
  () => ({
    totalPages: detailQuery.data.value?.issues.totalPages,
    fetching: detailQuery.isFetching.value,
  }),
  ({ totalPages, fetching }) => {
    if (!fetching && totalPages != null && page.value > totalPages) {
      page.value = totalPages
    }
  },
)
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="flex max-h-[85vh] w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
      <DialogHeader class="mx-0 mt-0 shrink-0 rounded-none px-6 py-4">
        <DialogTitle>Run issues</DialogTitle>
        <DialogDescription>
          Errors that blocked this run from becoming ACTIVE.
          <template v-if="fileName">
            <TableTextLink v-if="canDownload" :loading="downloadPending" @click="downloadFile">
              {{ fileName }}
            </TableTextLink>
            <template v-else> {{ fileName }}</template>
          </template>
        </DialogDescription>
      </DialogHeader>

      <div class="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        <div class="grid gap-3">
          <div v-if="showToolbar" class="grid gap-2">
            <Input
              v-model="queryInput"
              size="sm"
              aria-label="Filter issues"
              placeholder="Filter by row, error, CCGID, position, or PL3"
            />
            <div v-if="showChips" class="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                size="xs"
                :variant="selectedCode ? 'outline' : 'secondary'"
                :aria-pressed="!selectedCode"
                @click="selectCode('')"
              >
                All
                <span class="tabular-nums text-muted-foreground">{{ queryTotal }}</span>
              </Button>
              <Button
                v-for="item in summaries"
                :key="item.code"
                type="button"
                size="xs"
                :variant="selectedCode === item.code ? 'secondary' : 'outline'"
                :aria-pressed="selectedCode === item.code"
                @click="selectCode(item.code)"
              >
                {{ issueCodeLabel(item.code) }}
                <span class="tabular-nums text-muted-foreground">{{ item.count }}</span>
              </Button>
            </div>
          </div>

          <ListLoading v-if="detailQuery.isPending.value && !detailQuery.data.value" />
          <p
            v-else-if="!detailQuery.isError.value && !issues.length"
            class="text-sm text-muted-foreground"
          >
            {{ hasActiveFilter ? 'No issues match this filter.' : 'No issues on this run.' }}
          </p>
          <div
            v-else-if="!detailQuery.isError.value"
            class="min-w-0 overflow-x-auto rounded-lg border bg-card"
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead class="w-20">Row</TableHead>
                  <TableHead>Error</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow v-for="issue in issues" :key="issue.id">
                  <TableCell class="align-top">{{ issue.sourceRow ?? '—' }}</TableCell>
                  <TableCell class="whitespace-normal align-top break-words">
                    {{ displayIssueMessage(issue) }}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>

          <TablePager
            v-if="total > 0"
            :total="total"
            :page="page"
            :page-size="pageSize"
            label="issues"
            @update:page="page = $event"
            @update:page-size="
              (size) => {
                pageSize = size
                page = 1
              }
            "
          />
        </div>
      </div>

      <DialogFooter class="mx-0 mt-0 mb-0 shrink-0 rounded-none px-5 py-3">
        <Button type="button" variant="outline" @click="open = false">Close</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
