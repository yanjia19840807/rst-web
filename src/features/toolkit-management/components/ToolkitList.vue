<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { toast } from 'vue-sonner'

import ConfirmDialog from '@/components/ConfirmDialog.vue'
import PageActions from '@/components/PageActions.vue'
import QueryPanel from '@/components/QueryPanel.vue'
import TablePager from '@/components/TablePager.vue'
import { Button } from '@/components/ui/button'
import { COLUMN_LAYOUT } from '@/components/ui/data-table/columnSizingStorage'
import { nextColumnSort, type ColumnSort } from '@/components/ui/data-table/columnSort'
import { DataTable } from '@/components/ui/data-table'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'

import CreateExerciseDialog from '@/features/exercise-management/components/CreateExerciseDialog.vue'
import ToolkitInfoDialog from '@/features/exercise-management/components/ToolkitInfoDialog.vue'
import { snapshotFromToolkit } from '@/features/exercise-management/snapshotFromToolkit'
import type { Exercise } from '@/features/exercise-management/types'
import type { TimesheetAlignmentView } from '@/features/timesheet-alignment/types'

import { toolkitApi } from '../api'
import { useManagedToolkitsQuery } from '../api/queries'
import type { SupervisorToolkit, ToolkitListQuery } from '../types'
import { createToolkitColumns, TOOLKIT_TEXT_SORT_COLUMNS } from './toolkitColumns'

const router = useRouter()

const emptyFilters = () => ({
  name: '',
  center: '',
  domain: '',
  pl3Code: '',
  carrier: '',
  site: '',
  customerCountry: '',
  enabled: '',
})

const draft = reactive(emptyFilters())
const applied = reactive(emptyFilters())
const page = ref(1)
const pageSize = ref(10)
const sort = ref<ColumnSort | null>(null)
const fieldClass = 'w-[220px]'

const listQuery = computed<ToolkitListQuery>(() => ({
  name: applied.name.trim() || undefined,
  center: applied.center || undefined,
  domain: applied.domain || undefined,
  pl3Code: applied.pl3Code || undefined,
  carrier: applied.carrier || undefined,
  site: applied.site || undefined,
  customerCountry: applied.customerCountry || undefined,
  enabled:
    applied.enabled === 'true' ? true : applied.enabled === 'false' ? false : undefined,
  page: page.value,
  pageSize: pageSize.value,
  sort: sort.value?.id,
  direction: sort.value?.direction,
}))

function toggleSort(id: string) {
  sort.value = nextColumnSort(sort.value, id, TOOLKIT_TEXT_SORT_COLUMNS)
  page.value = 1
}

const toolkitsQuery = useManagedToolkitsQuery(listQuery)
const toolkits = computed(() => toolkitsQuery.data.value?.items ?? [])
const total = computed(() => toolkitsQuery.data.value?.total ?? 0)
const centerOptions = computed(() => toolkitsQuery.data.value?.centers ?? [])
const domainOptions = computed(() => toolkitsQuery.data.value?.domains ?? [])
const pl3Options = computed(() => toolkitsQuery.data.value?.pl3s ?? [])
const carrierOptions = computed(() => toolkitsQuery.data.value?.carriers ?? [])
const siteOptions = computed(() => toolkitsQuery.data.value?.sites ?? [])
const countryOptions = computed(() => toolkitsQuery.data.value?.customerCountries ?? [])
const loading = computed(() => toolkitsQuery.isPending.value && !toolkitsQuery.data.value)
const exportingId = ref<string | null>(null)
const exportTarget = ref<SupervisorToolkit | null>(null)
const exportOpen = ref(false)
const createOpen = ref(false)
const createToolkit = ref<SupervisorToolkit | null>(null)
const createToolkits = computed(() => (createToolkit.value ? [createToolkit.value] : []))
const toolkitInfoOpen = ref(false)
const toolkitSnapshot = ref<Exercise['snapshot'] | null>(null)
const toolkitAlignment = ref<TimesheetAlignmentView | null>(null)

function applySearch() {
  Object.assign(applied, { ...draft })
  page.value = 1
}

function clearFilters() {
  Object.assign(draft, emptyFilters())
  Object.assign(applied, emptyFilters())
  page.value = 1
}

watch(
  () => ({
    totalPages: toolkitsQuery.data.value?.totalPages,
    fetching: toolkitsQuery.isFetching.value,
  }),
  ({ totalPages, fetching }) => {
    if (!fetching && totalPages != null && page.value > totalPages) {
      page.value = totalPages
    }
  },
)

watch(
  () => toolkitsQuery.isError.value,
  (isError) => {
    if (isError) {
      toast.error(
        toolkitsQuery.error.value instanceof Error
          ? toolkitsQuery.error.value.message
          : 'Could not load toolkits.',
      )
    }
  },
)

const columns = computed(() =>
  createToolkitColumns({
    sort: sort.value,
    onSort: toggleSort,
    exportingId: exportingId.value,
    onCreate: createExercise,
    onExport: requestExport,
    onEdit: (id) =>
      void router.push({
        name: 'supervisor-toolkit-edit',
        params: { id },
      }),
    onToolkitInfo: openToolkitInfo,
  }),
)

function openToolkitInfo(toolkit: SupervisorToolkit) {
  toolkitSnapshot.value = snapshotFromToolkit(toolkit)
  toolkitAlignment.value = toolkit.alignment ?? null
  toolkitInfoOpen.value = true
}

function createExercise(toolkit: SupervisorToolkit) {
  if (toolkit.outOfSync || toolkit.enabled === false) return
  createToolkit.value = toolkit
  createOpen.value = true
}

function onCreated(exercise: Exercise) {
  createOpen.value = false
  void router.push({ name: 'supervisor-exercise-detail', params: { id: exercise.id } })
}

function requestExport(toolkit: SupervisorToolkit) {
  if (exportingId.value) return
  exportTarget.value = toolkit
  exportOpen.value = true
}

async function confirmExport() {
  const toolkit = exportTarget.value
  if (!toolkit || exportingId.value) return
  exportingId.value = toolkit.id
  try {
    const result = await toolkitApi.exportWorkbook(toolkit.id)
    const url = URL.createObjectURL(result.blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = result.filename
    anchor.click()
    URL.revokeObjectURL(url)
    exportOpen.value = false
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Export failed.')
  } finally {
    exportingId.value = null
  }
}
</script>

<template>
  <div class="grid min-w-0 gap-4">
    <PageActions>
      <Button @click="router.push({ name: 'supervisor-toolkit-new' })">Add Toolkit</Button>
    </PageActions>

    <Card>
      <CardContent class="space-y-3">
        <QueryPanel @search="applySearch" @clear="clearFilters">
          <label class="grid gap-1.5 text-xs text-muted-foreground">
            Toolkit
            <Input
              v-model="draft.name"
              :class="fieldClass"
              placeholder="Search toolkit name"
            />
          </label>
          <label class="grid gap-1.5 text-xs text-muted-foreground">
            GBS Center
            <NativeSelect
              :class="fieldClass"
              :model-value="draft.center"
              @update:model-value="draft.center = String($event ?? '')"
             placeholder="All">
              <option v-for="center in centerOptions" :key="center" :value="center">
                {{ center }}
              </option>
            </NativeSelect>
          </label>
          <label class="grid gap-1.5 text-xs text-muted-foreground">
            Domain
            <NativeSelect
              :class="fieldClass"
              :model-value="draft.domain"
              @update:model-value="draft.domain = String($event ?? '')"
             placeholder="All">
              <option v-for="domain in domainOptions" :key="domain" :value="domain">
                {{ domain }}
              </option>
            </NativeSelect>
          </label>
          <label class="grid gap-1.5 text-xs text-muted-foreground">
            PL3
            <NativeSelect
              :class="fieldClass"
              :model-value="draft.pl3Code"
              @update:model-value="draft.pl3Code = String($event ?? '')"
             placeholder="All">
              <option v-for="pl3 in pl3Options" :key="pl3.code" :value="pl3.code">
                {{ pl3.name }}
              </option>
            </NativeSelect>
          </label>
          <label class="grid gap-1.5 text-xs text-muted-foreground">
            Carrier
            <NativeSelect
              :class="fieldClass"
              :model-value="draft.carrier"
              @update:model-value="draft.carrier = String($event ?? '')"
             placeholder="All">
              <option v-for="carrier in carrierOptions" :key="carrier" :value="carrier">
                {{ carrier }}
              </option>
            </NativeSelect>
          </label>
          <label class="grid gap-1.5 text-xs text-muted-foreground">
            GBS Site
            <NativeSelect
              :class="fieldClass"
              :model-value="draft.site"
              @update:model-value="draft.site = String($event ?? '')"
             placeholder="All">
              <option v-for="site in siteOptions" :key="site" :value="site">
                {{ site }}
              </option>
            </NativeSelect>
          </label>
          <label class="grid gap-1.5 text-xs text-muted-foreground">
            Customer Country
            <NativeSelect
              :class="fieldClass"
              :model-value="draft.customerCountry"
              @update:model-value="draft.customerCountry = String($event ?? '')"
             placeholder="All">
              <option
                v-for="country in countryOptions"
                :key="country"
                :value="country"
              >
                {{ country }}
              </option>
            </NativeSelect>
          </label>
          <label class="grid gap-1.5 text-xs text-muted-foreground">
            Status
            <NativeSelect
              :class="fieldClass"
              :model-value="draft.enabled"
              @update:model-value="draft.enabled = String($event ?? '')"
             placeholder="All">
              <option value="true">Enabled</option>
              <option value="false">Disabled</option>
            </NativeSelect>
          </label>
        </QueryPanel>

        <DataTable
          resizable
          :column-layout-key="COLUMN_LAYOUT.supervisorToolkits"
          :columns="columns"
          :data="toolkits"
          :pending="loading"
          empty-text="No Toolkit is currently available."
          table-class="min-w-[2160px]"
          :get-row-id="(row) => row.id"
        />

        <TablePager
          :total="total"
          :page="page"
          :page-size="pageSize"
          label="toolkits"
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

    <CreateExerciseDialog
      v-model:open="createOpen"
      lock-toolkit
      :toolkits="createToolkits"
      :initial-toolkit-id="createToolkit?.id"
      @created="onCreated"
    />

    <ToolkitInfoDialog
      v-model:open="toolkitInfoOpen"
      :snapshot="toolkitSnapshot"
      :alignment="toolkitAlignment"
    />

    <ConfirmDialog
      v-model:open="exportOpen"
      title="Export Toolkit"
      :description="
        exportTarget
          ? `Download the Excel workbook for ${exportTarget.name}?`
          : 'Download the Excel workbook?'
      "
      confirm-label="Export"
      confirm-variant="default"
      :pending="Boolean(exportingId)"
      @confirm="confirmExport"
    />
  </div>
</template>

