<script setup lang="ts">
import type { HTMLAttributes } from 'vue'

import InfoHint from '@/components/InfoHint.vue'
import { cn } from '@/lib/utils'

export type DetailRow = {
  key?: string
  label: string
  value?: string | number | null
  strong?: boolean
  hint?: string
}

const props = withDefaults(
  defineProps<{
    rows: DetailRow[]
    class?: HTMLAttributes['class']
    /** Field pairs per visual row. Default 1 keeps label | value stacked. */
    columns?: 1 | 2
    /** `words` can split ISO dates at hyphens; `normal` wraps on spaces only. */
    wrap?: 'words' | 'normal'
  }>(),
  { columns: 1, wrap: 'words' },
)

const valueWrapClass = props.wrap === 'normal' ? 'break-normal' : 'break-words'

function displayValue(value: DetailRow['value']) {
  if (value === 0) return '0'
  return value == null || value === '' ? '—' : String(value)
}

function slotName(row: DetailRow) {
  return row.key ?? row.label
}
</script>

<template>
  <dl
    :class="
      cn(
        'grid text-sm',
        props.columns === 2
          ? 'grid-cols-[minmax(12.5rem,1fr)_minmax(0,1fr)] gap-x-4 sm:grid-cols-[minmax(12.5rem,1fr)_minmax(0,1fr)_minmax(12.5rem,1fr)_minmax(0,1fr)] sm:gap-x-8'
          : 'grid-cols-[minmax(5.5rem,max-content)_minmax(0,1fr)] gap-x-4',
        props.class,
      )
    "
  >
    <template v-if="props.columns === 2">
      <template v-for="row in rows" :key="slotName(row)">
        <dt class="border-b py-2 pr-1 text-muted-foreground">
          <span class="inline-flex items-center gap-1.5">
            <span>{{ row.label }}</span>
            <InfoHint v-if="row.hint" :title="row.label" :description="row.hint" />
          </span>
        </dt>
        <dd
          class="min-w-0 border-b py-2"
          :class="[valueWrapClass, row.strong ? 'font-medium' : undefined]"
        >
          <slot :name="slotName(row)" :row="row">
            {{ displayValue(row.value) }}
          </slot>
        </dd>
      </template>
    </template>
    <template v-else>
      <template v-for="row in rows" :key="slotName(row)">
        <dt class="max-w-40 border-b py-2 pr-1 text-muted-foreground">
          <span class="inline-flex items-center gap-1.5">
            <span>{{ row.label }}</span>
            <InfoHint v-if="row.hint" :title="row.label" :description="row.hint" />
          </span>
        </dt>
        <dd
          class="min-w-0 border-b py-2"
          :class="[valueWrapClass, row.strong ? 'font-medium' : undefined]"
        >
          <slot :name="slotName(row)" :row="row">
            {{ displayValue(row.value) }}
          </slot>
        </dd>
      </template>
    </template>
  </dl>
</template>
