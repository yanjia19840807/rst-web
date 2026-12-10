<script setup lang="ts">
import { computed } from 'vue'

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import DetailTable from '@/components/DetailTable.vue'

import type { TmsSession } from '../types'

const open = defineModel<boolean>('open', { default: false })

const props = defineProps<{
  session: TmsSession | null
  elapsed: string
}>()

const emit = defineEmits<{
  pause: []
  end: []
}>()

const rows = computed(() => {
  const item = props.session
  if (!item) return []
  return [
    { label: 'Toolkit', value: item.toolkitName || '—' },
    { label: 'TASK', value: item.subtaskName || '—' },
    { label: 'Reference', value: item.reference || '—' },
    { label: 'Elapsed', value: props.elapsed || '—' },
  ]
})
</script>

<template>
  <AlertDialog v-model:open="open">
    <AlertDialogContent class="sm:max-w-md">
      <AlertDialogHeader>
        <AlertDialogTitle>Session still running</AlertDialogTitle>
        <AlertDialogDescription>
          This session is still running. Elapsed time includes any time you were away. Continue
          timing, or pause or end it before starting another.
        </AlertDialogDescription>
      </AlertDialogHeader>

      <DetailTable v-if="rows.length" :rows="rows" />

      <AlertDialogFooter>
        <AlertDialogCancel>Continue</AlertDialogCancel>
        <Button type="button" variant="outline" @click="emit('pause')">Pause</Button>
        <Button type="button" variant="secondary" @click="emit('end')">End</Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
