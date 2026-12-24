<script setup lang="ts">
import { computed, ref, watch } from 'vue'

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
  REQUIRED_EXPORT_SECTION,
  TOOLKIT_EXPORT_GROUPS,
  TOOLKIT_EXPORT_SECTIONS,
  VOLUME_EXPORT_ITEMS,
  defaultExportSections,
  toggleAllExportSections,
  toggleExportSection,
  toggleVolumeExportSections,
  volumeExportState,
  type ToolkitExportSection,
} from '../exportSections'

const open = defineModel<boolean>('open', { default: false })

const props = withDefaults(
  defineProps<{
    toolkitName?: string
    pending?: boolean
  }>(),
  {
    toolkitName: undefined,
    pending: false,
  },
)

const emit = defineEmits<{
  confirm: [sections: ToolkitExportSection[]]
}>()

const selected = ref<ToolkitExportSection[]>(defaultExportSections())

const selectedCount = computed(() => selected.value.length)
const totalCount = TOOLKIT_EXPORT_SECTIONS.length
const allSelected = computed(() => selectedCount.value === totalCount)
const someSelected = computed(() => selectedCount.value > 0 && !allSelected.value)
const volumeState = computed(() => volumeExportState(selected.value))
const canExport = computed(() => selectedCount.value > 0 && !props.pending)

const description = computed(() =>
  props.toolkitName
    ? `Choose the content to include in the Excel workbook for ${props.toolkitName}.`
    : 'Choose the content to include in the Excel workbook.',
)

watch(open, (value) => {
  if (value) selected.value = defaultExportSections()
})

function isSelected(id: ToolkitExportSection) {
  return selected.value.includes(id)
}

function onToggle(id: ToolkitExportSection, event: Event) {
  selected.value = toggleExportSection(
    selected.value,
    id,
    (event.target as HTMLInputElement).checked,
  )
}

function onToggleAll(event: Event) {
  selected.value = toggleAllExportSections((event.target as HTMLInputElement).checked)
}

function onToggleVolume(event: Event) {
  selected.value = toggleVolumeExportSections(
    selected.value,
    (event.target as HTMLInputElement).checked,
  )
}

function confirm() {
  if (!canExport.value) return
  emit('confirm', [...selected.value])
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent
      class="flex max-h-[80vh] w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-md"
      :close-on-outside="!pending"
      :show-close-button="!pending"
    >
      <DialogHeader class="mx-0 mt-0 shrink-0 rounded-none px-6 py-4">
        <DialogTitle>Export Toolkit</DialogTitle>
        <DialogDescription>{{ description }}</DialogDescription>
      </DialogHeader>

      <div class="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        <div class="grid gap-4 rounded-lg border bg-card p-4">
          <label
            class="flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3 py-2"
          >
            <span class="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                class="size-4 accent-primary"
                :checked="allSelected"
                :indeterminate="someSelected"
                :disabled="pending"
                @change="onToggleAll"
              />
              Select all
            </span>
            <span class="text-xs text-muted-foreground">{{ selectedCount }} of {{ totalCount }}</span>
          </label>

          <div class="grid gap-4">
            <section v-for="group in TOOLKIT_EXPORT_GROUPS" :key="group.key" class="grid gap-1.5">
              <h3 class="text-xs font-semibold text-muted-foreground">
                {{ group.label }}
              </h3>
              <label
                v-for="item in group.items"
                :key="item.id"
                class="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm"
                :class="
                  item.id === REQUIRED_EXPORT_SECTION
                    ? 'cursor-default'
                    : 'cursor-pointer hover:bg-accent'
                "
                @click="item.id === REQUIRED_EXPORT_SECTION ? $event.preventDefault() : undefined"
              >
                <input
                  type="checkbox"
                  class="size-4 accent-primary"
                  :checked="isSelected(item.id)"
                  :disabled="pending"
                  :aria-disabled="item.id === REQUIRED_EXPORT_SECTION || undefined"
                  :tabindex="item.id === REQUIRED_EXPORT_SECTION ? -1 : undefined"
                  @click="item.id === REQUIRED_EXPORT_SECTION ? $event.preventDefault() : undefined"
                  @change="item.id === REQUIRED_EXPORT_SECTION ? undefined : onToggle(item.id, $event)"
                />
                <span class="min-w-0 flex-1">{{ item.label }}</span>
                <span
                  v-if="item.id === REQUIRED_EXPORT_SECTION"
                  class="text-xs text-muted-foreground"
                >
                  Required
                </span>
              </label>

            </section>

            <section class="grid gap-1.5">
              <h3 class="text-xs font-semibold text-muted-foreground">Volume Input</h3>
              <label
                class="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent"
              >
                <input
                  type="checkbox"
                  class="size-4 accent-primary"
                  :checked="volumeState.all"
                  :indeterminate="volumeState.some"
                  :disabled="pending"
                  @change="onToggleVolume"
                />
                Volume Input
              </label>
              <label
                v-for="item in VOLUME_EXPORT_ITEMS"
                :key="item.id"
                class="flex cursor-pointer items-center gap-2 rounded-md py-1.5 pr-2 pl-8 text-sm hover:bg-accent"
              >
                <input
                  type="checkbox"
                  class="size-4 accent-primary"
                  :checked="isSelected(item.id)"
                  :disabled="pending"
                  @change="onToggle(item.id, $event)"
                />
                {{ item.label }}
              </label>
            </section>
          </div>
        </div>
      </div>

      <DialogFooter class="mx-0 mt-0 mb-0 shrink-0 rounded-none px-5 py-3">
        <Button variant="outline" :disabled="pending" @click="open = false">Cancel</Button>
        <Button :disabled="!canExport" :loading="pending" @click="confirm">
          {{ pending ? 'Exporting…' : 'Export' }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
