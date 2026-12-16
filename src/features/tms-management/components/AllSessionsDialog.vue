<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { toast } from 'vue-sonner'

import ListLoading from '@/components/ListLoading.vue'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import ToolkitInfoPanel from '@/features/exercise-management/components/ToolkitInfoPanel.vue'
import { snapshotFromToolkit } from '@/features/exercise-management/snapshotFromToolkit'
import { useToolkitQuery } from '@/features/toolkit-management/api/queries'

import TmsSessionDetail from './TmsSessionDetail.vue'
import TmsSessionsList from './TmsSessionsList.vue'

const open = defineModel<boolean>('open', { default: false })
const selectedSessionId = ref('')
const selectedToolkitId = ref('')

const showingList = computed(() => !selectedSessionId.value && !selectedToolkitId.value)
const toolkitQuery = useToolkitQuery(selectedToolkitId)
watch(
  () => toolkitQuery.isError.value && open.value && Boolean(selectedToolkitId.value),
  (isError) => {
    if (!isError) return
    toast.error(
      toolkitQuery.error.value instanceof Error
        ? toolkitQuery.error.value.message
        : 'Could not load toolkit info.',
    )
  },
)
const toolkitSnapshot = computed(() => {
  const toolkit = toolkitQuery.data.value
  return toolkit ? snapshotFromToolkit(toolkit) : null
})

watch(open, (isOpen) => {
  if (isOpen) return
  selectedSessionId.value = ''
  selectedToolkitId.value = ''
})

function openSession(id: string) {
  selectedToolkitId.value = ''
  selectedSessionId.value = id
}

function openToolkitInfo(toolkitId: string) {
  selectedSessionId.value = ''
  selectedToolkitId.value = toolkitId
}

function backToList() {
  selectedSessionId.value = ''
  selectedToolkitId.value = ''
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent
      class="flex max-h-[calc(100vh-2rem)] w-[min(1440px,calc(100vw-2rem))] max-w-[calc(100vw-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-[calc(100vw-2rem)]"
    >
      <DialogHeader class="mx-0 mt-0 shrink-0 rounded-none px-6 py-4">
        <DialogTitle>
          {{
            selectedToolkitId
              ? 'Toolkit Info'
              : selectedSessionId
                ? 'TMS Session Detail'
                : 'Completed Sessions'
          }}
        </DialogTitle>
        <DialogDescription>
          {{
            selectedToolkitId
              ? 'Read-only Process Mapping, Shared KPI Scope Split, and Subtasks.'
              : selectedSessionId
                ? 'Read-only timing session.'
                : 'Completed timing sessions with filters and export.'
          }}
        </DialogDescription>
      </DialogHeader>
      <div class="flex min-h-0 min-w-0 flex-1 flex-col px-5 py-4">
          <div
            class="all-sessions-list flex min-h-0 min-w-0 flex-1 flex-col"
            :class="{ hidden: !showingList }"
          >
            <TmsSessionsList
              v-if="open"
              embedded
              @open="openSession"
              @toolkit-info="openToolkitInfo"
            />
          </div>
          <div v-if="selectedSessionId" class="grid min-h-0 flex-1 gap-4 overflow-y-auto">
            <Button
              variant="link"
              class="h-auto w-fit px-0 font-semibold"
              @click="backToList"
            >
              ← Back to Completed Sessions
            </Button>
            <TmsSessionDetail embedded :session-id="selectedSessionId" />
          </div>
          <div v-else-if="selectedToolkitId" class="grid min-h-0 flex-1 gap-4 overflow-y-auto">
            <Button
              variant="link"
              class="h-auto w-fit px-0 font-semibold"
              @click="backToList"
            >
              ← Back to Completed Sessions
            </Button>
            <ListLoading v-if="toolkitQuery.isPending.value" />
            <ToolkitInfoPanel
              v-else-if="!toolkitQuery.isError.value"
              embedded
              :snapshot="toolkitSnapshot"
              :alignment="toolkitQuery.data.value?.alignment"
            />
          </div>
      </div>
    </DialogContent>
  </Dialog>
</template>
