<script setup lang="ts">
import { computed } from 'vue'

import { COLUMN_LAYOUT } from '@/components/ui/data-table/columnSizingStorage'
import { DataTable } from '@/components/ui/data-table'
import type { ColumnSort } from '@/components/ui/data-table/columnSort'

import type { Exercise } from '../types'
import { IN_PROGRESS_TAB, VALIDATED_TAB } from '../workflowLabels'
import { createExerciseListColumns } from './exerciseListColumns'

type TabKey = typeof IN_PROGRESS_TAB | typeof VALIDATED_TAB

const props = defineProps<{
  activeTab: TabKey
  rows: Exercise[]
  loading: boolean
  sort?: ColumnSort | null
}>()

const emit = defineEmits<{
  open: [exercise: Exercise]
  toolkitInfo: [exercise: Exercise]
  sort: [id: string]
}>()

const columns = computed(() =>
  createExerciseListColumns({
    onOpen: (exercise) => emit('open', exercise),
    onToolkitInfo: (exercise) => emit('toolkitInfo', exercise),
    sort: props.sort,
    onSort: (id) => emit('sort', id),
  }),
)

const columnVisibility = computed(() => {
  const inProgress = props.activeTab === IN_PROGRESS_TAB
  return {
    submittedAt: true,
    archivedAt: !inProgress,
    currentStep: inProgress,
    currentReviewer: inProgress,
    aging: inProgress,
  }
})
</script>

<template>
  <DataTable
    resizable
    :column-layout-key="COLUMN_LAYOUT.supervisorExercises"
    :columns="columns"
    :data="rows"
    :pending="loading"
    :empty-text="`No ${activeTab} exercises.`"
    :table-class="activeTab === IN_PROGRESS_TAB ? 'min-w-[2560px]' : 'min-w-[2480px]'"
    :get-row-id="(row) => row.id"
    :column-visibility="columnVisibility"
  />
</template>
