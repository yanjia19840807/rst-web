<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { toast } from 'vue-sonner'
import { useQueryClient } from '@tanstack/vue-query'

import QueryPanel from '@/components/QueryPanel.vue'
import SharePointSyncDialog from '@/components/SharePointSyncDialog.vue'
import TablePager from '@/components/TablePager.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { COLUMN_LAYOUT } from '@/components/ui/data-table/columnSizingStorage'
import { nextColumnSort, type ColumnSort } from '@/components/ui/data-table/columnSort'
import { DataTable } from '@/components/ui/data-table'
import { triggerDownload } from '@/features/exercise-management/downloadBlob'
import TimesheetSyncFilterFields from '@/features/timesheet-sync/components/TimesheetSyncFilterFields.vue'
import TimesheetSyncIssuesDialog from '@/features/timesheet-sync/components/TimesheetSyncIssuesDialog.vue'
import {
  UPLOAD_TEXT_SORT_COLUMNS,
  createInterimActiveColumns,
  createInterimUploadColumns,
} from '@/features/timesheet-sync/components/timesheetSyncColumns'
import { useTimesheetSyncOverviewQuery } from '@/features/timesheet-sync/api/queries'
import {
  emptyTimesheetSyncFilters,
  toSyncDateRange,
} from '@/features/timesheet-sync/timesheetSyncFilters'
import type { TimesheetSyncOverviewQuery, TimesheetSyncRunHeader } from '@/features/timesheet-sync/types'

import { sourceDataApi } from '../api'
import { sourceDataQueryKeys, useCenterSourcesQuery } from '../queries'
import { sourceKindLabel } from '../labels'
import SiteMappingDialog from './SiteMappingDialog.vue'

const interimKinds = [
  { value: 'MYHR', label: 'MyHR' },
  { value: 'SHARED_KPI', label: 'SKPI' },
]
const periodKinds = ['SHARED_KPI']

const props = withDefaults(defineProps<{ active?: boolean }>(), { active: true })
const sourcesQuery = useCenterSourcesQuery()
const sharePointCenters = computed(() =>
  (sourcesQuery.data.value ?? [])
    .filter((row) => row.mode === 'MYHR_SKPI' || row.pendingMode === 'MYHR_SKPI')
    .map((row) => ({
      id: row.center,
      label:
        row.pendingMode === 'MYHR_SKPI' && row.mode !== 'MYHR_SKPI'
          ? `${row.center} (pending)`
          : row.center,
    })),
)
const pendingSwitchNotice = computed(() => {
  const names = (sourcesQuery.data.value ?? [])
    .filter((row) => row.pendingMode === 'MYHR_SKPI' && row.mode !== 'MYHR_SKPI')
    .map((row) => row.center)
  if (!names.length) return ''
  return `${names.join(', ')} can switch to MyHR + SKPI once both MyHR and SKPI have synced. Review and confirm the switch in Center source.`
})
const queryClient = useQueryClient()
const draft = reactive(emptyTimesheetSyncFilters())
const applied = reactive(emptyTimesheetSyncFilters())
const page = ref(1)
const pageSize = ref(10)
const sort = ref<ColumnSort | null>(null)
const uploading = ref<'myhr' | 'skpi' | null>(null)
const sharePointOpen = ref(false)
const sharePointPending = ref(false)
const sharePointOptions = [
  { id: 'MYHR', label: 'MyHR' },
  { id: 'SHARED_KPI', label: 'SKPI' },
]
const siteOpen = ref(false)
const issuesOpen = ref(false)
const issuesRunId = ref<string | null>(null)
const downloadingIds = ref<string[]>([])
const myHrInput = ref<HTMLInputElement | null>(null)
const skpiInput = ref<HTMLInputElement | null>(null)

const activeQueries = interimKinds.map((option) =>
  useTimesheetSyncOverviewQuery(
    computed(() => ({
      kind: option.value,
      status: 'ACTIVE',
      page: 1,
      pageSize: 5,
    })),
    () => props.active,
  ),
)
const listQuery = computed<TimesheetSyncOverviewQuery>(() => {
  const dates = toSyncDateRange(applied, periodKinds)
  return {
    kind: applied.kind || 'INTERIM',
    status: applied.status || undefined,
    dateFrom: dates.dateFrom,
    dateTo: dates.dateTo,
    page: page.value,
    pageSize: pageSize.value,
    sort: sort.value?.id,
    direction: sort.value?.direction,
  }
})

function toggleSort(id: string) {
  sort.value = nextColumnSort(sort.value, id, UPLOAD_TEXT_SORT_COLUMNS)
  page.value = 1
}
const runsQuery = useTimesheetSyncOverviewQuery(listQuery, () => props.active)
const activeRows = computed(() => activeQueries.flatMap((query) => query.data.value?.runs.items ?? []))
const runs = computed(() => runsQuery.data.value?.runs.items ?? [])
const total = computed(() => runsQuery.data.value?.runs.total ?? 0)
const activeLoading = computed(() =>
  activeQueries.some((query) => query.isPending.value && !query.data.value),
)
const runsLoading = computed(() => runsQuery.isPending.value && !runsQuery.data.value)
const hasUploadFilters = computed(() =>
  Boolean(applied.kind || applied.status || applied.syncDateFrom || applied.syncDateTo),
)
const activeColumns = computed(() =>
  createInterimActiveColumns({
    onViewIssues: openIssues,
    onDownload: (row) => downloadRun(row),
    downloadingIds: downloadingIds.value,
  }),
)
const uploadColumns = computed(() =>
  createInterimUploadColumns({
    sort: sort.value,
    onSort: toggleSort,
    onViewIssues: openIssues,
    onDownload: (row) => downloadRun(row),
    downloadingIds: downloadingIds.value,
  }),
)

function openIssues(row: TimesheetSyncRunHeader) {
  issuesRunId.value = row.id
  issuesOpen.value = true
}

function openSite() {
  siteOpen.value = true
}

function applyUploads() {
  Object.assign(applied, { ...draft })
  page.value = 1
}

function clearUploads() {
  Object.assign(draft, emptyTimesheetSyncFilters())
  Object.assign(applied, emptyTimesheetSyncFilters())
  page.value = 1
}

async function downloadRun(row: TimesheetSyncRunHeader) {
  if (!row.hasSourceFile || !row.id || downloadingIds.value.includes(row.id)) return
  downloadingIds.value = [...downloadingIds.value, row.id]
  try {
    const result = await sourceDataApi.download(row.id, row.sourceFileName || 'source.xlsx')
    triggerDownload(result.blob, result.filename)
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'File is no longer available.')
  } finally {
    downloadingIds.value = downloadingIds.value.filter((id) => id !== row.id)
  }
}

function openSharePointSync() {
  if (sharePointPending.value || uploading.value) return
  sharePointOpen.value = true
}

async function syncFromSharePoint({ kinds }: { kinds: string[] }) {
  sharePointOpen.value = false
  if (sharePointPending.value) return
  sharePointPending.value = true
  try {
    await sourceDataApi.startSharePoint(kinds)
    const deadline = Date.now() + 15 * 60 * 1000
    let finished = false
    while (Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 2000))
      const status = await sourceDataApi.sharePointStatus()
      if (!status.running) {
        finished = true
        break
      }
    }
    if (!finished) {
      throw new Error('SharePoint sync is still running. Refresh this page in a few minutes.')
    }
    await queryClient.invalidateQueries({ queryKey: sourceDataQueryKeys.all })
    await queryClient.invalidateQueries({ queryKey: ['timesheet-sync'] })
    toast.success('SharePoint sync finished. ACTIVE snapshots shows the recomputed files.')
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Could not sync from SharePoint.')
  } finally {
    sharePointPending.value = false
  }
}

async function onFile(kindName: 'myhr' | 'skpi', event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || uploading.value) return
  uploading.value = kindName
  try {
    const result = await sourceDataApi.upload(kindName, file)
    await queryClient.invalidateQueries({ queryKey: sourceDataQueryKeys.all })
    await queryClient.invalidateQueries({ queryKey: ['timesheet-sync'] })
    page.value = 1
    const issues = result.issueCount
    const label = sourceKindLabel[result.kind] ?? result.kind
    const issueText =
      issues > 0 ? ` ${issues} row issue${issues === 1 ? '' : 's'} recorded.` : ''
    toast.success(
      result.status === 'ARCHIVED'
        ? `Imported ${label}. A newer period is already current, so this file was kept in history.${issueText}`
        : `Imported ${label}.${issueText}`,
    )
    if (issues > 0) {
      issuesRunId.value = result.id
      issuesOpen.value = true
    }
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Upload failed.')
  } finally {
    uploading.value = null
  }
}

</script>

<template>
  <div class="grid min-w-0 gap-4">
    <div class="flex flex-wrap items-center justify-end gap-2">
      <input ref="myHrInput" type="file" accept=".xlsx" class="hidden" @change="onFile('myhr', $event)" />
      <input ref="skpiInput" type="file" accept=".xlsx" class="hidden" @change="onFile('skpi', $event)" />
      <Button variant="outline" :loading="sharePointPending" @click="openSharePointSync">
        {{ sharePointPending ? 'Syncing…' : 'Sync from SharePoint' }}
      </Button>
      <Button variant="outline" @click="openSite()">Site mapping</Button>
      <Button variant="outline" :loading="uploading === 'myhr'" @click="myHrInput?.click()">
        Upload MyHR
      </Button>
      <Button variant="outline" :loading="uploading === 'skpi'" @click="skpiInput?.click()">
        Upload SKPI
      </Button>
    </div>

    <SharePointSyncDialog
      v-model:open="sharePointOpen"
      :options="sharePointOptions"
      :centers="sharePointCenters"
      fixed-centers
      :notice="pendingSwitchNotice"
      :pending="sharePointPending"
      description="Recompute the current ACTIVE file for the selected reports. MyHR and SKPI are global files, so every center below is rebuilt."
      @confirm="syncFromSharePoint"
    />

    <Card>
      <CardHeader>
        <div>
          <CardTitle>ACTIVE snapshots</CardTitle>
          <CardDescription>
            The SKPI upload with the latest data period becomes the current snapshot. A new
            successful MyHR upload replaces the current MyHR snapshot.
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent class="space-y-3">
        <DataTable
          resizable
          :column-layout-key="COLUMN_LAYOUT.interimActiveSnapshots"
          :columns="activeColumns"
          :data="activeRows"
          :pending="activeLoading"
          empty-text="No ACTIVE snapshots."
          table-class="min-w-[980px]"
          :get-row-id="(row) => row.id"
        />
      </CardContent>
    </Card>

    <Card class="mt-4">
      <CardHeader>
        <div>
          <CardTitle>Recent uploads</CardTitle>
          <CardDescription>
            History of MyHR and SKPI uploads, including failed attempts.
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent class="space-y-3">
        <QueryPanel title="Filters" @search="applyUploads" @clear="clearUploads">
          <TimesheetSyncFilterFields
            :draft="draft"
            :show-center="false"
            :show-source="false"
            show-status
            :kind-options="interimKinds"
            :period-kinds="periodKinds"
          />
        </QueryPanel>
        <DataTable
          resizable
          :column-layout-key="COLUMN_LAYOUT.interimRecentUploads"
          :columns="uploadColumns"
          :data="runs"
          :pending="runsLoading"
          :empty-text="hasUploadFilters ? 'No matching uploads.' : 'No uploads yet.'"
          table-class="min-w-[980px]"
          :get-row-id="(row) => row.id"
        />
        <TablePager
          :total="total"
          :page="page"
          :page-size="pageSize"
          label="uploads"
          @update:page="page = $event"
          @update:page-size="
            (size) => {
              pageSize = size
              page = 1
            }
          "
        />
      </CardContent>
    </Card>

    <SiteMappingDialog v-model:open="siteOpen" />
    <TimesheetSyncIssuesDialog v-model:open="issuesOpen" :run-id="issuesRunId" />
  </div>
</template>
