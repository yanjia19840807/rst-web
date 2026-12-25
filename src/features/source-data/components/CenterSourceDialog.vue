<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { toast } from 'vue-sonner'
import { useQueryClient } from '@tanstack/vue-query'
import { TriangleAlert } from '@lucide/vue'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { NativeSelect } from '@/components/ui/native-select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import ListLoading from '@/components/ListLoading.vue'

import { sourceDataApi } from '../api'
import { pendingSwitchBody, pendingSwitchTitle, readyToSwitch } from '../centerSwitch'
import { sourceDataQueryKeys, useCenterSourcesQuery } from '../queries'
import type { CenterSourceMode } from '../types'
import SwitchPreviewDialog from './SwitchPreviewDialog.vue'

const open = defineModel<boolean>('open', { default: false })

const queryClient = useQueryClient()
const centersQuery = useCenterSourcesQuery()
const drafts = ref<Record<string, CenterSourceMode>>({})
const saving = ref(false)
const confirmOpen = ref(false)
const previewOpen = ref(false)
const previewCenter = ref('')

const rows = computed(() => centersQuery.data.value ?? [])
const pendingRows = computed(() => rows.value.filter((row) => row.pendingMode))
function selectedMode(center: string, mode: CenterSourceMode, pendingMode: CenterSourceMode | null) {
  return drafts.value[center] ?? pendingMode ?? mode
}
const dirty = computed(() =>
  rows.value.some((row) => selectedMode(row.center, row.mode, row.pendingMode) !== (row.pendingMode ?? row.mode)),
)

watch(
  [open, () => centersQuery.data.value],
  () => {
    if (!open.value) return
    const next: Record<string, CenterSourceMode> = {}
    for (const row of centersQuery.data.value ?? []) next[row.center] = row.pendingMode ?? row.mode
    drafts.value = next
  },
  { immediate: true },
)

function openPreview(center: string) {
  previewCenter.value = center
  previewOpen.value = true
}

function save() {
  if (saving.value) return
  if (!dirty.value) {
    toast.warning('No changes to save.')
    return
  }
  confirmOpen.value = true
}

async function commit() {
  if (saving.value) return
  saving.value = true
  try {
    for (const row of rows.value) {
      const mode = drafts.value[row.center]
      if (!mode || mode === (row.pendingMode ?? row.mode)) continue
      await sourceDataApi.updateCenter(row.center, mode)
    }
    await queryClient.invalidateQueries({ queryKey: sourceDataQueryKeys.all })
    toast.success('Center source saved. The current source stays in effect until you confirm the switch.')
    confirmOpen.value = false
    open.value = false
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Could not save center source.')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="flex max-h-[85vh] w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
      <DialogHeader class="mx-0 mt-0 shrink-0 rounded-none px-5 py-4">
        <DialogTitle>Center source</DialogTitle>
        <DialogDescription>
          This setting decides which source each center uses: Timesheet or MyHR + SKPI.
        </DialogDescription>
      </DialogHeader>
      <div class="min-h-0 flex-1 overflow-auto px-5 py-4">
        <ListLoading v-if="centersQuery.isPending.value && !rows.length" />
        <div v-else class="grid min-w-0 gap-4">
          <Alert v-if="!pendingRows.length" variant="warning" role="note">
            <TriangleAlert />
            <AlertDescription>
              A change stays pending until both files of the new source sync and you confirm the switch.
            </AlertDescription>
          </Alert>
          <Alert v-for="row in pendingRows" :key="row.center" variant="warning" role="status">
            <TriangleAlert />
            <AlertTitle>{{ pendingSwitchTitle(row) }}</AlertTitle>
            <AlertDescription>{{ pendingSwitchBody(row) }}</AlertDescription>
            <AlertAction v-if="readyToSwitch(row)">
              <Button type="button" size="sm" variant="outline" @click="openPreview(row.center)">
                Preview impact
              </Button>
            </AlertAction>
          </Alert>
          <div class="min-w-0 overflow-x-auto rounded-lg border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Center</TableHead>
                  <TableHead>Source</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow v-for="row in rows" :key="row.center">
                  <TableCell class="font-medium">{{ row.center }}</TableCell>
                  <TableCell>
                    <NativeSelect
                      :model-value="drafts[row.center] ?? row.pendingMode ?? row.mode"
                      class="w-[180px]"
                      @update:model-value="drafts[row.center] = String($event) as CenterSourceMode"
                    >
                      <option value="TIMESHEET">Timesheet</option>
                      <option value="MYHR_SKPI">MyHR + SKPI</option>
                    </NativeSelect>
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
      <DialogFooter class="mx-0 mt-0 mb-0 shrink-0 rounded-none px-5 py-3">
        <Button type="button" variant="outline" :disabled="saving" @click="open = false">
          Cancel
        </Button>
        <Button type="button" :loading="saving" @click="save">
          {{ saving ? 'Saving…' : 'Save' }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
  <ConfirmDialog
    v-model:open="confirmOpen"
    title="Change center source"
    description="The center keeps its current source until both files of the new source sync and you confirm the switch from the impact preview. Choosing the current source again cancels the change."
    confirm-label="Save"
    confirm-variant="default"
    :pending="saving"
    @confirm="commit"
  />
  <SwitchPreviewDialog v-model:open="previewOpen" :center="previewCenter" />
</template>
