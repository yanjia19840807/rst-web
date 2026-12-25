<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { toast } from 'vue-sonner'
import { useQueryClient } from '@tanstack/vue-query'

import ConfirmDialog from '@/components/ConfirmDialog.vue'
import ListLoading from '@/components/ListLoading.vue'
import { Button } from '@/components/ui/button'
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
import { triggerDownload } from '@/features/exercise-management/downloadBlob'

import { sourceDataApi } from '../api'
import { attentionTotal, previewFilesText, sourceModeLabel } from '../centerSwitch'
import { sourceDataQueryKeys, useSwitchPreviewQuery } from '../queries'

const open = defineModel<boolean>('open', { default: false })
const props = defineProps<{ center: string }>()

const queryClient = useQueryClient()
const previewQuery = useSwitchPreviewQuery(() => props.center, open)
const selected = ref('')
const confirmOpen = ref(false)
const switching = ref(false)
const exporting = ref(false)

/** Hidden while it reloads, so an outdated preview is never confirmed. */
const preview = computed(() =>
  previewQuery.isFetching.value || previewQuery.isError.value ? undefined : previewQuery.data.value,
)
const section = computed(
  () =>
    preview.value?.sections.find((item) => item.key === selected.value) ?? preview.value?.sections[0],
)
const attention = computed(() => (preview.value ? attentionTotal(preview.value) : 0))
const errorText = computed(() =>
  previewQuery.error.value instanceof Error
    ? previewQuery.error.value.message
    : 'Could not load the preview.',
)

watch(open, (value) => {
  if (value) selected.value = ''
})

async function exportExcel() {
  if (exporting.value) return
  exporting.value = true
  try {
    const { blob, filename } = await sourceDataApi.exportSwitchPreview(props.center)
    triggerDownload(blob, filename)
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Export failed.')
  } finally {
    exporting.value = false
  }
}

async function confirmSwitch() {
  const current = preview.value
  if (!current || switching.value) return
  switching.value = true
  try {
    await sourceDataApi.confirmSwitch(current.center, current.token)
    toast.success(`${current.center} now uses ${sourceModeLabel(current.pendingMode)}.`)
    confirmOpen.value = false
    open.value = false
    // Every page reads people and processes through the center source.
    void queryClient.invalidateQueries({
      predicate: (query) => query.queryKey[1] !== 'switch-preview',
    })
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Could not switch the source.')
    confirmOpen.value = false
    void previewQuery.refetch()
    void queryClient.invalidateQueries({ queryKey: sourceDataQueryKeys.centers })
  } finally {
    switching.value = false
  }
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="flex max-h-[90vh] w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl">
      <DialogHeader class="mx-0 mt-0 shrink-0 rounded-none px-5 py-4">
        <DialogTitle>Switch impact: {{ center }}</DialogTitle>
        <DialogDescription v-if="preview">
          {{ sourceModeLabel(preview.mode) }} ({{ previewFilesText(preview.currentFiles) }}) →
          {{ sourceModeLabel(preview.pendingMode) }} ({{ previewFilesText(preview.pendingFiles) }})
        </DialogDescription>
        <DialogDescription v-else>Compares the current source with the new one.</DialogDescription>
      </DialogHeader>

      <div class="min-h-0 flex-1 overflow-auto px-5 py-4">
        <ListLoading v-if="previewQuery.isFetching.value" />
        <p v-else-if="!preview" role="alert" class="text-sm text-destructive">{{ errorText }}</p>
        <div v-else class="grid min-w-0 gap-4">
          <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <button
              v-for="item in preview.sections"
              :key="item.key"
              type="button"
              class="rounded-lg border bg-card p-3 text-left hover:bg-muted/50 aria-pressed:border-primary"
              :aria-pressed="item.key === section?.key"
              @click="selected = item.key"
            >
              <span class="block text-xs text-muted-foreground">{{ item.title }}</span>
              <span class="block text-lg font-semibold tabular-nums">{{ item.total }}</span>
              <span
                class="block text-xs"
                :class="item.attention ? 'text-destructive' : 'text-muted-foreground'"
              >
                {{ item.attention ? `${item.attention} need attention` : 'No new problems' }}
              </span>
            </button>
          </div>
          <p class="text-sm text-muted-foreground">
            {{ preview.newPeople }} people are only in the new source and gain access.
          </p>

          <section v-if="section" class="grid min-w-0 gap-2">
            <h3 class="text-sm font-medium">{{ section.title }}</h3>
            <p class="text-sm text-muted-foreground">{{ section.note }}</p>
            <p v-if="!section.rows.length" class="rounded-lg border p-4 text-sm text-muted-foreground">
              No changes.
            </p>
            <div v-else class="min-w-0 overflow-x-auto rounded-lg border bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead v-for="column in section.columns" :key="column">{{ column }}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow v-for="(row, rowIndex) in section.rows" :key="rowIndex">
                    <TableCell
                      v-for="(value, index) in row"
                      :key="index"
                      class="max-w-xs whitespace-normal align-top"
                    >
                      {{ value }}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
            <p v-if="section.total > section.rows.length" class="text-xs text-muted-foreground">
              Showing the first {{ section.rows.length }} of {{ section.total }}. Export to see all.
            </p>
          </section>
        </div>
      </div>

      <DialogFooter class="mx-0 mt-0 mb-0 shrink-0 rounded-none px-5 py-3 sm:items-center">
        <Button
          type="button"
          variant="outline"
          class="sm:mr-auto"
          :disabled="!preview"
          :loading="exporting"
          @click="exportExcel"
        >
          Export Excel
        </Button>
        <Button type="button" variant="outline" :disabled="switching" @click="open = false">
          Close
        </Button>
        <Button type="button" :disabled="!preview || switching" @click="confirmOpen = true">
          Switch
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
  <ConfirmDialog
    v-if="preview || switching"
    v-model:open="confirmOpen"
    title="Switch center source"
    :description="`${center} will read ${preview ? sourceModeLabel(preview.pendingMode) : 'the new source'} immediately, for every user.`"
    :warning="attention ? `${attention} items need attention after the switch.` : undefined"
    confirm-label="Switch"
    :confirm-variant="attention ? 'destructive' : 'default'"
    :pending="switching"
    @confirm="confirmSwitch"
  />
</template>
