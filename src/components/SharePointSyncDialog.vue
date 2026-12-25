<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { TriangleAlert } from '@lucide/vue'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

export type SharePointSyncOption = {
  id: string
  label: string
}

export type SharePointSyncSelection = {
  kinds: string[]
  centers: string[]
}

const open = defineModel<boolean>('open', { default: false })

const props = withDefaults(
  defineProps<{
    title?: string
    description?: string
    options: SharePointSyncOption[]
    centers?: SharePointSyncOption[]
    defaultCenterIds?: string[]
    /** Lists the centers without checkboxes. Every listed center is synced. */
    fixedCenters?: boolean
    notice?: string
    pending?: boolean
  }>(),
  {
    title: 'Sync from SharePoint',
    description: 'Choose what to sync. Each selected item is recomputed, and the data sources it uses are read again.',
    centers: () => [],
    defaultCenterIds: () => [],
    fixedCenters: false,
    notice: '',
    pending: false,
  },
)

const emit = defineEmits<{
  confirm: [selection: SharePointSyncSelection]
}>()

const checked = ref<string[]>([])
const checkedCenters = ref<string[]>([])

const selectedCenters = computed(() =>
  props.fixedCenters ? props.centers.map((center) => center.id) : checkedCenters.value,
)

const canConfirm = computed(
  () => checked.value.length > 0 && selectedCenters.value.length > 0 && !props.pending,
)

function resetSelection() {
  checked.value = props.options.map((option) => option.id)
  const defaults = new Set(props.defaultCenterIds)
  checkedCenters.value = props.centers
    .filter((center) => defaults.has(center.id))
    .map((center) => center.id)
}

watch(open, (value) => {
  if (value) resetSelection()
})

watch(
  () => props.centers,
  () => {
    if (open.value && checkedCenters.value.length === 0) resetSelection()
  },
)

function toggle(list: string[], id: string, on: boolean) {
  if (on) {
    return list.includes(id) ? list : [...list, id]
  }
  return list.filter((item) => item !== id)
}

function confirm() {
  if (!canConfirm.value) return
  emit('confirm', { kinds: [...checked.value], centers: [...selectedCenters.value] })
}
</script>

<template>
  <AlertDialog v-model:open="open">
    <AlertDialogContent class="data-[size=default]:sm:max-w-lg">
      <AlertDialogHeader>
        <AlertDialogTitle>{{ title }}</AlertDialogTitle>
        <AlertDialogDescription>{{ description }}</AlertDialogDescription>
      </AlertDialogHeader>
      <div class="grid gap-4">
        <Alert v-if="notice" variant="warning" role="status">
          <TriangleAlert />
          <AlertDescription>{{ notice }}</AlertDescription>
        </Alert>
        <div class="grid gap-2">
          <p class="text-sm font-medium">Reports</p>
          <div class="flex flex-wrap gap-x-4 gap-y-2">
          <label
            v-for="option in options"
            :key="option.id"
            class="flex items-center gap-2 text-sm"
          >
            <input
              type="checkbox"
              class="size-4 accent-primary"
              :checked="checked.includes(option.id)"
              :disabled="pending"
              @change="checked = toggle(checked, option.id, ($event.target as HTMLInputElement).checked)"
            />
            {{ option.label }}
          </label>
          </div>
        </div>
        <div class="grid gap-2">
          <p class="text-sm font-medium">Centers</p>
          <ul v-if="fixedCenters" class="flex flex-wrap gap-x-4 gap-y-2 text-sm">
            <li v-for="center in centers" :key="center.id">{{ center.label }}</li>
          </ul>
          <div v-else class="flex flex-wrap gap-x-4 gap-y-2">
          <label
            v-for="center in centers"
            :key="center.id"
            class="flex items-center gap-2 text-sm"
          >
            <input
              type="checkbox"
              class="size-4 accent-primary"
              :checked="checkedCenters.includes(center.id)"
              :disabled="pending"
              @change="
                checkedCenters = toggle(
                  checkedCenters,
                  center.id,
                  ($event.target as HTMLInputElement).checked,
                )
              "
            />
            {{ center.label }}
          </label>
          </div>
        </div>
      </div>
      <AlertDialogFooter>
        <AlertDialogCancel :disabled="pending">Cancel</AlertDialogCancel>
        <Button type="button" :disabled="!canConfirm" @click="confirm">Sync</Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
