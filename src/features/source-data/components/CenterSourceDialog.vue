<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { toast } from 'vue-sonner'
import { useQueryClient } from '@tanstack/vue-query'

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
import { sourceDataQueryKeys, useCenterSourcesQuery } from '../queries'
import type { CenterSourceMode } from '../types'

const open = defineModel<boolean>('open', { default: false })

const queryClient = useQueryClient()
const centersQuery = useCenterSourcesQuery()
const drafts = ref<Record<string, CenterSourceMode>>({})
const saving = ref(false)
const saveError = ref('')
const confirmOpen = ref(false)

const rows = computed(() => centersQuery.data.value ?? [])
function selectedMode(center: string, mode: CenterSourceMode, pendingMode: CenterSourceMode | null) {
  return drafts.value[center] ?? pendingMode ?? mode
}
const dirty = computed(() =>
  rows.value.some((row) => selectedMode(row.center, row.mode, row.pendingMode) !== (row.pendingMode ?? row.mode)),
)

watch(
  [open, () => centersQuery.data.value],
  () => {
    saveError.value = ''
    if (!open.value) return
    const next: Record<string, CenterSourceMode> = {}
    for (const row of centersQuery.data.value ?? []) next[row.center] = row.pendingMode ?? row.mode
    drafts.value = next
  },
  { immediate: true },
)

watch(dirty, (value) => {
  if (value) saveError.value = ''
})

function save() {
  if (saving.value) return
  if (!dirty.value) {
    saveError.value = 'No changes to save.'
    return
  }
  saveError.value = ''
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
    toast.success('Center source saved. The current import stays in effect until the new source syncs.')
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
        <Table v-else>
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
                <p
                  v-if="row.pendingMode && (drafts[row.center] ?? row.pendingMode) === row.pendingMode"
                  class="mt-1 text-xs text-muted-foreground"
                >
                  Pending. Still reading {{ row.mode === 'TIMESHEET' ? 'Timesheet' : 'MyHR + SKPI' }}.
                </p>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
      <DialogFooter class="mx-0 mt-0 mb-0 shrink-0 rounded-none px-5 py-3 sm:items-center">
        <p class="text-left text-sm text-muted-foreground sm:mr-auto sm:max-w-xs">
          A change stays pending until that source is synced. Switching back to the current source cancels it.
        </p>
        <Button type="button" variant="outline" :disabled="saving" @click="open = false">
          Cancel
        </Button>
        <p v-if="saveError" class="text-xs text-destructive sm:mr-auto">{{ saveError }}</p>
        <Button type="button" :loading="saving" @click="save">
          {{ saving ? 'Saving…' : 'Save' }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
  <ConfirmDialog
    v-model:open="confirmOpen"
    title="Change center source"
    description="Until the next sync of the new source succeeds, the current import and mappings stay in effect. Switching back to the current source before that sync cancels the change."
    confirm-label="Save"
    confirm-variant="default"
    :pending="saving"
    @confirm="commit"
  />
</template>
