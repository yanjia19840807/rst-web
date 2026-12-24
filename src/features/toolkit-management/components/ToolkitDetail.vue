<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { toast } from 'vue-sonner'

import CreatedByText from '@/components/CreatedByText.vue'
import DetailTable, { type DetailRow } from '@/components/DetailTable.vue'
import ListLoading from '@/components/ListLoading.vue'
import PageActions from '@/components/PageActions.vue'
import PageBackButton from '@/components/PageBackButton.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import CreateExerciseDialog from '@/features/exercise-management/components/CreateExerciseDialog.vue'
import ToolkitInfoPanel from '@/features/exercise-management/components/ToolkitInfoPanel.vue'
import { snapshotFromToolkit } from '@/features/exercise-management/snapshotFromToolkit'
import { exerciseLocationFromToolkit } from '@/features/exercise-management/exerciseOrigin'
import type { Exercise } from '@/features/exercise-management/types'
import TimesheetAlignmentAlert from '@/features/timesheet-alignment/components/TimesheetAlignmentAlert.vue'
import { joinCommaTokens } from '@/lib/commaTokens'
import { formatInstantForCenter } from '@/lib/datetime'

import { toolkitApi } from '../api'
import { useToolkitLatestStateQuery, useToolkitQuery } from '../api/queries'
import type { ToolkitExportSection } from '../exportSections'
import ExportToolkitDialog from './ExportToolkitDialog.vue'
import ScopeAgentsCard from './ScopeAgentsCard.vue'
import ToolkitAssociatedDataPanel from './ToolkitAssociatedDataPanel.vue'
import ToolkitRelatedExercises from './ToolkitRelatedExercises.vue'

const props = defineProps<{
  toolkitId: string
}>()

const router = useRouter()
const toolkitIdRef = computed(() => props.toolkitId)
const toolkitQuery = useToolkitQuery(toolkitIdRef)
const latestQuery = useToolkitLatestStateQuery(toolkitIdRef)

const toolkit = computed(() => toolkitQuery.data.value ?? null)
const latest = computed(() => latestQuery.data.value ?? null)
const loading = computed(
  () =>
    (toolkitQuery.isPending.value && !toolkitQuery.data.value) ||
    (latestQuery.isPending.value && !latestQuery.data.value),
)
const snapshot = computed(() => (toolkit.value ? snapshotFromToolkit(toolkit.value) : null))
const createDisabled = computed(
  () => Boolean(toolkit.value?.outOfSync) || toolkit.value?.enabled === false,
)

const createOpen = ref(false)
const exportOpen = ref(false)
const exporting = ref(false)
const createToolkits = computed(() => (toolkit.value ? [toolkit.value] : []))

const infoRows = computed<DetailRow[]>(() => {
  if (!toolkit.value) return []
  const rows: DetailRow[] = [
    { label: 'Toolkit', value: toolkit.value.name, strong: true },
    { key: 'status', label: 'Status', value: '' },
    { label: 'GBS Center', value: toolkit.value.center },
    { label: 'Domain', value: toolkit.value.domain },
    { label: 'PL1', value: toolkit.value.pl1 },
    { label: 'PL2', value: toolkit.value.pl2 },
    { label: 'PL3', value: toolkit.value.pl3Name },
    {
      label: 'Customer Country',
      value:
        joinCommaTokens(toolkit.value.sharedKpiSelections.map((item) => item.customerCountry)) ||
        '—',
    },
    {
      label: 'Created at',
      value: formatInstantForCenter(toolkit.value.createdAt, toolkit.value.center),
    },
  ]
  if (toolkit.value.createdBy) {
    rows.push({ key: 'createdBy', label: 'Created by', value: '' })
  }
  return rows
})

watch(
  () => toolkitQuery.isError.value,
  (isError) => {
    if (!isError) return
    toast.error(
      toolkitQuery.error.value instanceof Error
        ? toolkitQuery.error.value.message
        : 'Could not load Toolkit.',
    )
    void router.push({ name: 'supervisor-toolkits' })
  },
)

watch(
  () => latestQuery.isError.value,
  (isError) => {
    if (!isError) return
    toast.error(
      latestQuery.error.value instanceof Error
        ? latestQuery.error.value.message
        : 'Could not load Toolkit Associated Data.',
    )
  },
)

function onCreated(exercise: Exercise) {
  createOpen.value = false
  void router.push(exerciseLocationFromToolkit(exercise.id, toolkit.value?.id ?? props.toolkitId))
}

async function confirmExport(sections: ToolkitExportSection[]) {
  if (!toolkit.value || exporting.value) return
  exporting.value = true
  try {
    const result = await toolkitApi.exportWorkbook(toolkit.value.id, sections)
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
    exporting.value = false
  }
}
</script>

<template>
  <ListLoading v-if="loading" class="h-48" />
  <div v-else-if="toolkit" class="grid gap-4">
    <PageActions>
      <PageBackButton @click="router.push({ name: 'supervisor-toolkits' })">
        Back to Toolkit List
      </PageBackButton>
      <Button variant="outline" :disabled="exporting" @click="exportOpen = true">
        {{ exporting ? 'Exporting…' : 'Export' }}
      </Button>
      <Button
        variant="outline"
        :disabled="createDisabled"
        :title="
          createDisabled
            ? 'Enable the Toolkit and fix Shared KPI scope before creating an Exercise.'
            : undefined
        "
        @click="createOpen = true"
      >
        Create Exercise
      </Button>
      <Button @click="router.push({ name: 'supervisor-toolkit-edit', params: { id: toolkit.id } })">
        Edit
      </Button>
    </PageActions>

    <TimesheetAlignmentAlert audience="toolkit" :alignment="toolkit.alignment" />

    <div class="grid items-stretch gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <Card>
        <CardHeader>
          <CardTitle class="text-base">Toolkit Info</CardTitle>
        </CardHeader>
        <CardContent class="grid gap-4">
          <section class="grid gap-3">
            <h3 class="text-sm font-semibold">Process Mapping</h3>
            <DetailTable :rows="infoRows" :columns="2">
              <template #status>
                <StatusBadge :status="toolkit.enabled === false ? 'Disabled' : 'Enabled'" />
              </template>
              <template #createdBy>
                <CreatedByText :actor="toolkit.createdBy" />
              </template>
            </DetailTable>
          </section>
          <ToolkitInfoPanel
            flat
            :show-mapping="false"
            :snapshot="snapshot"
            :alignment="toolkit.alignment"
          />
        </CardContent>
      </Card>
      <ScopeAgentsCard
        :center="toolkit.center"
        :supervisor-position-id="toolkit.supervisorPositionId"
        :pl3-code="toolkit.pl3Code"
      />
    </div>

    <ToolkitRelatedExercises
      :toolkit-id="toolkit.id"
      :exercises="latest?.exercises ?? []"
      :center="toolkit.center"
    />

    <ToolkitAssociatedDataPanel :latest="latest" :loading="latestQuery.isFetching.value" />

    <CreateExerciseDialog
      v-model:open="createOpen"
      lock-toolkit
      :toolkits="createToolkits"
      :initial-toolkit-id="toolkit.id"
      @created="onCreated"
    />

    <ExportToolkitDialog
      v-model:open="exportOpen"
      :toolkit-name="toolkit.name"
      :pending="exporting"
      @confirm="confirmExport"
    />
  </div>
</template>
