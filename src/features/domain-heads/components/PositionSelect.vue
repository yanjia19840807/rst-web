<script setup lang="ts">
import { computed } from 'vue'

import PositionPicker, { type PositionPickerRow } from '@/components/PositionPicker.vue'

import { useCenterPositionsQuery } from '../api/queries'

const props = defineProps<{
  center: string
  disabled?: boolean
  triggerClass?: string
}>()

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
</script>

<template>
  <PositionPicker
    v-model:many="many"
    multiple
    empty-label="Select positions"
    :items="items"
    :disabled="disabled || positionsQuery.isPending.value"
    :trigger-class="triggerClass"
    :empty-text="positionsQuery.isError.value ? 'Could not load positions' : 'No positions in this Center'"
  />
</template>
