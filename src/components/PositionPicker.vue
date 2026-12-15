<script setup lang="ts">
import { BriefcaseIcon, XIcon } from '@lucide/vue'
import { computed, ref, watch } from 'vue'
import { watchDebounced } from '@vueuse/core'

import TablePager from '@/components/TablePager.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  PickerClearButton,
  pickerClearFooterClass,
  pickerPopoverClass,
  pickerTriggerClass,
  pickerTriggerIconClass,
  pickerTriggerLabelClass,
  pickerTriggerWrapClass,
} from '@/components/ui/picker'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

export type PositionPickerRow = {
  id: string
  roles: string[]
  occupantName?: string | null
}

const props = withDefaults(
  defineProps<{
    items: PositionPickerRow[]
    emptyLabel?: string
    emptyText?: string
    disabled?: boolean
    invalid?: boolean
    triggerClass?: string
    multiple?: boolean
  }>(),
  {
    emptyLabel: 'Select a position',
    emptyText: 'No positions found',
    multiple: false,
  },
)

const model = defineModel<string | null>({ default: null })
const many = defineModel<string[]>('many', { default: () => [] })

const open = ref(false)
const queryInput = ref('')
const appliedQuery = ref('')
const page = ref(1)
const pageSize = ref(10)

const matched = computed(() => {
  const needle = appliedQuery.value.trim().toLowerCase()
  if (!needle) return props.items
  return props.items.filter((row) =>
    [row.id, row.occupantName, ...row.roles].some((part) =>
      (part ?? '').toLowerCase().includes(needle),
    ),
  )
})

const pageItems = computed(() => {
  const start = (page.value - 1) * pageSize.value
  return matched.value.slice(start, start + pageSize.value)
})

const remembered = ref(new Map<string, PositionPickerRow>())

const selected = computed(() => props.items.find((row) => row.id === model.value) ?? null)

const selectedMany = computed(() =>
  many.value.map((id) => {
    const live = props.items.find((row) => row.id === id)
    return live ?? remembered.value.get(id) ?? { id, roles: [], occupantName: null }
  }),
)

function occupantLabel(name?: string | null) {
  const value = name?.trim()
  return value ? value : '—'
}

function selectionLabel(row: { id: string; occupantName?: string | null }) {
  const name = row.occupantName?.trim()
  return name ? `${row.id} · ${name}` : row.id
}

const canClear = computed(() => {
  if (props.disabled) return false
  if (props.multiple) return many.value.length > 0
  return Boolean(model.value)
})

function remember(row: PositionPickerRow) {
  const next = new Map(remembered.value)
  next.set(row.id, row)
  remembered.value = next
}

function choose(row: PositionPickerRow) {
  if (props.multiple) {
    remember(row)
    many.value = many.value.includes(row.id)
      ? many.value.filter((id) => id !== row.id)
      : [...many.value, row.id]
    return
  }
  model.value = row.id
  open.value = false
}

function removeMany(id: string) {
  many.value = many.value.filter((item) => item !== id)
}

function clear() {
  if (!canClear.value) return
  if (props.multiple) {
    many.value = []
    return
  }
  model.value = null
  open.value = false
}

watchDebounced(
  queryInput,
  (value) => {
    appliedQuery.value = value.trim()
    page.value = 1
  },
  { debounce: 300 },
)

watch(open, (isOpen) => {
  if (isOpen) return
  queryInput.value = ''
  appliedQuery.value = ''
  page.value = 1
})

watch(
  () => matched.value.length,
  (total) => {
    const pages = Math.max(1, Math.ceil(total / pageSize.value) || 1)
    if (page.value > pages) page.value = pages
  },
)
</script>

<template>
  <Popover v-model:open="open">
    <div :class="cn(pickerTriggerWrapClass, 'w-full min-w-0 max-w-full overflow-hidden', triggerClass)">
      <PopoverTrigger as-child>
        <Button
          v-if="!multiple"
          type="button"
          variant="outline"
          :disabled="disabled"
          :aria-invalid="invalid || undefined"
          :data-placeholder="selected ? undefined : ''"
          :class="
            cn(
              pickerTriggerClass,
              'w-full min-w-0 max-w-full shrink overflow-hidden',
              canClear && 'pr-8',
            )
          "
          @keydown.delete.prevent="clear"
          @keydown.backspace.prevent="clear"
        >
          <BriefcaseIcon :class="pickerTriggerIconClass" />
          <span :class="cn('min-w-0 flex-1 truncate text-left', pickerTriggerLabelClass)">
            {{ selected ? selectionLabel(selected) : emptyLabel }}
          </span>
        </Button>
        <div
          v-else
          role="button"
          tabindex="0"
          :aria-disabled="disabled || undefined"
          :aria-invalid="invalid || undefined"
          :data-placeholder="selectedMany.length ? undefined : ''"
          :class="
            cn(
              pickerTriggerClass,
              'inline-flex h-auto min-h-9 w-full min-w-0 max-w-full cursor-pointer flex-wrap items-center justify-start gap-1.5 overflow-hidden rounded-lg border border-border bg-card px-2.5 py-1 text-sm shadow-xs hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-expanded:bg-muted dark:border-input dark:bg-input/30 dark:hover:bg-input/50',
              canClear && 'pr-8',
              disabled && 'pointer-events-none opacity-50',
            )
          "
          @keydown.delete.prevent="clear"
          @keydown.backspace.prevent="clear"
        >
          <BriefcaseIcon :class="cn(pickerTriggerIconClass, 'size-4')" />
          <span
            v-if="!selectedMany.length"
            :class="cn('truncate text-muted-foreground', pickerTriggerLabelClass)"
          >
            {{ emptyLabel }}
          </span>
          <Badge
            v-for="row in selectedMany"
            :key="row.id"
            variant="secondary"
            class="min-w-0 max-w-full shrink gap-1 overflow-hidden pr-1 font-normal"
          >
            <span class="min-w-0 truncate" :title="selectionLabel(row)">{{ selectionLabel(row) }}</span>
            <button
              type="button"
              class="rounded-sm text-muted-foreground hover:text-foreground"
              :aria-label="`Remove ${row.id}`"
              @pointerdown.stop
              @click.stop.prevent="removeMany(row.id)"
            >
              <XIcon class="size-3" />
            </button>
          </Badge>
        </div>
      </PopoverTrigger>
      <PickerClearButton v-if="canClear" label="Clear position" @click="clear" />
    </div>
    <PopoverContent
      :class="
        cn(
          pickerPopoverClass,
          'z-60 flex w-96 max-w-full min-w-0 flex-col gap-0 overflow-hidden',
        )
      "
      align="start"
      :collision-padding="8"
    >
      <div class="shrink-0 p-2">
        <Input v-model="queryInput" size="sm" placeholder="Search position or occupant" />
      </div>
      <div class="flex max-h-72 min-h-40 flex-col overflow-y-auto border-y">
        <div
          class="sticky top-0 z-10 grid grid-cols-[minmax(0,5.5rem)_minmax(0,1fr)] gap-3 border-b bg-popover px-2 py-1.5 text-sm font-medium text-muted-foreground"
        >
          <span>Position</span>
          <span>Occupant</span>
        </div>
        <button
          v-for="row in pageItems"
          :key="row.id"
          type="button"
          class="grid w-full min-w-0 grid-cols-[minmax(0,5.5rem)_minmax(0,1fr)] gap-3 px-2 py-1.5 text-left text-sm hover:bg-muted/50"
          :class="(multiple ? many.includes(row.id) : row.id === model) ? 'bg-muted' : undefined"
          @click="choose(row)"
        >
          <span class="min-w-0 truncate">{{ row.id }}</span>
          <span class="min-w-0 truncate" :title="occupantLabel(row.occupantName)">
            {{ occupantLabel(row.occupantName) }}
          </span>
        </button>
        <div
          v-if="!pageItems.length"
          class="flex flex-1 items-center justify-center px-3 py-8 text-sm text-muted-foreground"
        >
          {{ emptyText }}
        </div>
      </div>
      <TablePager
        class="mt-0 shrink-0 px-2 py-1.5"
        hide-summary
        size="xs"
        :total="matched.length"
        :page="page"
        :page-size="pageSize"
        label="positions"
        @update:page="page = $event"
        @update:page-size="
          (size) => {
            pageSize = size
            page = 1
          }
        "
      />
      <div v-if="canClear" :class="cn(pickerClearFooterClass, 'shrink-0')">
        <Button type="button" variant="ghost" size="sm" class="w-full" @click="clear">
          {{ multiple ? 'Clear all' : 'Clear' }}
        </Button>
      </div>
    </PopoverContent>
  </Popover>
</template>
