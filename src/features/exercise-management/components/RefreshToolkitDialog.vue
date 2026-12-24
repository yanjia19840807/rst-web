<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { toast } from 'vue-sonner'

import ConfirmDialog from '@/components/ConfirmDialog.vue'
import { showOperationNotices } from '@/composables/useOperationNotices'

import { exerciseApi } from '../api'
import { useExerciseMutations } from '../api/mutations'
import type { Exercise, ToolkitRefreshPreview } from '../types'

const open = defineModel<boolean>('open', { default: false })

const props = defineProps<{
  exercise: Exercise
}>()

const emit = defineEmits<{
  saved: [exercise: Exercise]
}>()

const { refreshToolkit } = useExerciseMutations()
const preview = ref<ToolkitRefreshPreview | null>(null)
const loading = ref(false)
const busy = computed(() => refreshToolkit.isPending.value)

const rows = computed(() =>
  (preview.value?.diffs ?? [])
    .filter((diff) => diff.currentValue !== diff.nextValue)
    .map((diff) => ({
      label: diff.field,
      value: `${diff.currentValue} → ${diff.nextValue}`,
    })),
)

watch(open, async (value) => {
  if (!value) {
    preview.value = null
    return
  }
  loading.value = true
  try {
    const next = await exerciseApi.previewToolkitRefresh(props.exercise.id)
    if (next.blocked) {
      open.value = false
      toast.warning(next.blockReason || 'Toolkit snapshot cannot be refreshed.')
      return
    }
    if (!next.changed) {
      open.value = false
      toast.success('Toolkit snapshot is already up to date.')
      return
    }
    preview.value = next
  } catch (error) {
    open.value = false
    toast.error(error instanceof Error ? error.message : 'Could not preview Toolkit refresh.')
  } finally {
    loading.value = false
  }
})

async function confirmRefresh() {
  try {
    const result = await refreshToolkit.mutateAsync(props.exercise.id)
    open.value = false
    emit('saved', result.exercise)
    const summary = 'Toolkit snapshot refreshed.'
    const shown = showOperationNotices({
      summary,
      notices: result.notices ?? [],
    })
    if (!shown) toast.success(summary)
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Could not refresh Toolkit snapshot.')
  }
}
</script>

<template>
  <ConfirmDialog
    :open="open && Boolean(preview) && !loading"
    title="Refresh from Toolkit"
    description="This replaces the frozen Toolkit snapshot. Saved forecast, sizing, and Slot simulation are cleared. Official is cleared. Re-run simulation and set Official again before Submit."
    confirm-label="Refresh"
    confirm-variant="default"
    :rows="rows"
    :pending="busy"
    wide
    @update:open="open = $event"
    @confirm="confirmRefresh"
    @cancel="open = false"
  />
</template>
