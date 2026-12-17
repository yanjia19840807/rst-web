<script setup lang="ts">
import { computed, watch } from 'vue'
import { toast } from 'vue-sonner'

import PositionPicker, { type PositionPickerRow } from '@/components/PositionPicker.vue'

import { useCenterPositionsQuery } from '../api/queries'

const props = withDefaults(
  defineProps<{
    center: string
    disabled?: boolean
    triggerClass?: string
    multiple?: boolean
    emptyLabel?: string
  }>(),
  {
    multiple: true,
    emptyLabel: 'Select positions',
  },
)

const single = defineModel<string | null>({ default: null })
const many = defineModel<string[]>('many', { default: () => [] })

const positionsQuery = useCenterPositionsQuery(
  () => props.center,
  () => Boolean(props.center.trim()),
)

const items = computed<PositionPickerRow[]>(() =>
  (positionsQuery.data.value ?? []).map((item) => ({
    id: item.id,
    roles: item.roles,
    occupantName: item.occupantName,
  })),
)

watch(
  () => positionsQuery.isError.value,
  (isError) => {
    if (!isError) return
    toast.error(
      positionsQuery.error.value instanceof Error
        ? positionsQuery.error.value.message
        : 'Could not load positions.',
    )
  },
)
</script>

<template>
  <PositionPicker
    v-model="single"
    v-model:many="many"
    :multiple="multiple"
    :empty-label="emptyLabel"
    :items="items"
    :disabled="disabled || positionsQuery.isPending.value"
    :trigger-class="triggerClass"
    empty-text="No positions in this Center"
  />
</template>
