<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { watchDebounced } from '@vueuse/core'

import TablePager from '@/components/TablePager.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { DataTable } from '@/components/ui/data-table'
import { COLUMN_LAYOUT } from '@/components/ui/data-table/columnSizingStorage'
import { nextColumnSort, type ColumnSort } from '@/components/ui/data-table/columnSort'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'

import { useToolkitScopeAgentsQuery } from '../api/queries'
import {
  scopeAgentsEmptyText,
  scopeAgentsFilterEmptyText,
  scopeAgentsHint,
} from '../scopeAgentsText'
import type { ToolkitScopeAgentsQuery } from '../types'
import {
  createScopeAgentColumns,
  SCOPE_AGENT_SORT_DEFAULT,
  SCOPE_AGENT_TEXT_SORT_COLUMNS,
} from './scopeAgentColumns'

const props = defineProps<{
  center: string
  supervisorPositionId: string
  pl3Code: string
}>()

const open = ref(false)
const queryInput = ref('')
const appliedQuery = ref('')
const page = ref(1)
const pageSize = ref(10)
const sort = ref<ColumnSort>({ ...SCOPE_AGENT_SORT_DEFAULT })

const ready = computed(
  () => Boolean(props.center && props.supervisorPositionId && props.pl3Code),
)

const summaryQuery = computed<ToolkitScopeAgentsQuery>(() => ({
  center: props.center,
  supervisorPositionId: props.supervisorPositionId,
  pl3Code: props.pl3Code,
  page: 1,
  pageSize: 1,
  sort: SCOPE_AGENT_SORT_DEFAULT.id,
  direction: SCOPE_AGENT_SORT_DEFAULT.direction,
}))

const listQuery = computed<ToolkitScopeAgentsQuery>(() => ({
  center: props.center,
  supervisorPositionId: props.supervisorPositionId,
  pl3Code: props.pl3Code,
  query: appliedQuery.value || undefined,
  page: page.value,
  pageSize: pageSize.value,
  sort: sort.value.id,
  direction: sort.value.direction,
}))

const summary = useToolkitScopeAgentsQuery(summaryQuery)
const list = useToolkitScopeAgentsQuery(listQuery, open)

const summaryView = computed(() => summary.data.value)
const listView = computed(() => list.data.value)
const items = computed(() => listView.value?.items ?? [])
const total = computed(() => listView.value?.total ?? 0)
const summaryTotal = computed(() => summaryView.value?.total ?? 0)
const summaryLoading = computed(() => ready.value && summary.isPending.value)
const listLoading = computed(() => open.value && list.isPending.value && !list.data.value)

const emptyText = computed(() => {
  if (!ready.value) return scopeAgentsEmptyText(undefined, false)
  if (list.isError.value) return 'Could not load Agents for this Toolkit.'
  if (items.value.length) return ''
  if (appliedQuery.value && !listView.value?.emptyReason) return scopeAgentsFilterEmptyText()
  return scopeAgentsEmptyText(listView.value ?? summaryView.value, true)
})

const countLabel = computed(() => {
  if (!ready.value) return '—'
  if (summaryLoading.value) return '…'
  if (summary.isError.value) return '—'
  return String(summaryTotal.value)
})

const statusText = computed(() => {
  if (!ready.value) return 'Select PL3 to see Agents who can use this Toolkit.'
  if (summaryLoading.value) return 'Loading Agents…'
  if (summary.isError.value) return 'Could not load Agents for this Toolkit.'
  if (summaryTotal.value) {
    return `${summaryTotal.value === 1 ? 'Agent' : 'Agents'} in current scope`
  }
  return scopeAgentsEmptyText(summaryView.value, true)
})

const columns = computed(() =>
  createScopeAgentColumns({
    sort: sort.value,
    onSort: toggleSort,
  }),
)

function toggleSort(id: string) {
  sort.value = nextColumnSort(sort.value, id, SCOPE_AGENT_TEXT_SORT_COLUMNS)
  page.value = 1
}

function resetDialog() {
  queryInput.value = ''
  appliedQuery.value = ''
  page.value = 1
  pageSize.value = 10
  sort.value = { ...SCOPE_AGENT_SORT_DEFAULT }
}

watchDebounced(
  queryInput,
  (value) => {
    appliedQuery.value = value.trim()
    page.value = 1
  },
  { debounce: 400 },
)

watch(
  () => [props.center, props.supervisorPositionId, props.pl3Code],
  () => {
    open.value = false
    resetDialog()
  },
)

watch(open, (isOpen) => {
  if (!isOpen) resetDialog()
})

watch(
  () => ({
    totalPages: list.data.value?.totalPages,
    fetching: list.isFetching.value,
  }),
  ({ totalPages, fetching }) => {
    if (!fetching && totalPages != null && page.value > totalPages) {
      page.value = totalPages
    }
  },
)
</script>

<template>
  <Card class="h-full">
    <CardHeader>
      <div>
        <CardTitle>Agents who can use this Toolkit</CardTitle>
        <p class="mt-1 text-xs text-muted-foreground">
          {{ scopeAgentsHint() }}
        </p>
      </div>
    </CardHeader>
    <CardContent class="grid gap-4">
      <div>
        <p class="text-3xl font-semibold tracking-tight">{{ countLabel }}</p>
        <p class="mt-1 text-sm text-muted-foreground">{{ statusText }}</p>
      </div>
      <Button variant="ghost" class="w-fit" :disabled="!ready" @click="open = true">
        View Agents
      </Button>
    </CardContent>
  </Card>

  <Dialog v-model:open="open">
    <DialogContent
      class="flex max-h-[85vh] w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl"
    >
      <DialogHeader class="mx-0 mt-0 shrink-0 rounded-none py-4 pl-6 pr-12">
        <DialogTitle>Agents who can use this Toolkit</DialogTitle>
        <DialogDescription>
          {{ scopeAgentsHint() }}
        </DialogDescription>
      </DialogHeader>

      <div class="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        <div class="grid gap-4">
          <Input v-model="queryInput" placeholder="Name / CCGID / Position" />
          <DataTable
            resizable
            :column-layout-key="COLUMN_LAYOUT.toolkitScopeAgents"
            :columns="columns"
            :data="items"
            :pending="listLoading"
            :empty-text="emptyText"
            :get-row-id="(row) => `${row.ccgid}-${row.positionId}`"
          />
          <TablePager
            :total="total"
            :page="page"
            :page-size="pageSize"
            label="agents"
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
        <Button variant="outline" @click="open = false">Close</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
