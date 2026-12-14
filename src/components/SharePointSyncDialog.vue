<script setup lang="ts">
import { computed, ref, watch } from 'vue'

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

const open = defineModel<boolean>('open', { default: false })

const props = withDefaults(
  defineProps<{
    title?: string
    description?: string
    options: SharePointSyncOption[]
    pending?: boolean
  }>(),
  {
    title: 'Sync from SharePoint',
    description: 'Choose what to sync. Each selected item is recomputed, and the data sources it uses are read again.',
    pending: false,
  },
)

const emit = defineEmits<{
  confirm: [kinds: string[]]
}>()

const checked = ref<string[]>([])

const canConfirm = computed(() => checked.value.length > 0 && !props.pending)

watch(open, (value) => {
  if (value) checked.value = props.options.map((option) => option.id)
})

function toggle(id: string, on: boolean) {
  if (on) {
    if (!checked.value.includes(id)) checked.value = [...checked.value, id]
    return
  }
  checked.value = checked.value.filter((item) => item !== id)
}

function confirm() {
  if (!canConfirm.value) return
  emit('confirm', [...checked.value])
}
</script>

<template>
  <AlertDialog v-model:open="open">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{{ title }}</AlertDialogTitle>
        <AlertDialogDescription>{{ description }}</AlertDialogDescription>
      </AlertDialogHeader>
      <div class="grid gap-2">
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
            @change="toggle(option.id, ($event.target as HTMLInputElement).checked)"
          />
          {{ option.label }}
        </label>
      </div>
      <AlertDialogFooter>
        <AlertDialogCancel :disabled="pending">Cancel</AlertDialogCancel>
        <Button type="button" :disabled="!canConfirm" @click="confirm">Sync</Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
