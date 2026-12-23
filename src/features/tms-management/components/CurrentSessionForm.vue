<script setup lang="ts">
import { computed } from 'vue'

import { Button } from '@/components/ui/button'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { NumberFieldControl } from '@/components/ui/number-field'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { fieldErrors } from '@/lib/fieldErrors'

import type { Toolkit } from '../types'

const props = defineProps<{
  toolkits: Toolkit[]
  toolkitId: string
  subtaskId: string
  processedVolume: number | '' | null
  reference: string
  remarks: string
  errors: Partial<
    Record<'toolkitId' | 'subtaskId' | 'processedVolume' | 'reference' | 'remarks', string>
  >
  disabled?: boolean
  toolkitLocked?: boolean
  pausedCount: number
  subtaskRequired?: boolean
  lockedSubtask?: { id: string; name: string } | null
}>()

const emit = defineEmits<{
  'update:toolkitId': [value: string]
  'update:subtaskId': [value: string]
  'update:processedVolume': [value: number | '']
  'update:reference': [value: string]
  'update:remarks': [value: string]
  'open-paused': []
  'open-sessions': []
  'open-toolkits': []
}>()

const selectedToolkit = computed(() =>
  props.toolkits.find((toolkit) => toolkit.id === props.toolkitId),
)

const startableToolkits = computed(() =>
  props.toolkits.filter(
    (toolkit) => toolkit.enabled !== false || toolkit.id === props.toolkitId,
  ),
)

const subtaskOptions = computed(() => {
  const items =
    selectedToolkit.value?.subtasks.filter(
      (subtask) => !subtask.isDeleted && subtask.enabled !== false,
    ) ?? []
  const locked = props.lockedSubtask
  if (locked?.id && !items.some((item) => item.id === locked.id)) {
    return [locked, ...items]
  }
  return items
})

function onToolkitChange(value: unknown) {
  if (props.toolkitLocked) return
  emit('update:toolkitId', String(value ?? ''))
}
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>Session</CardTitle>
      <CardAction class="flex items-center gap-4">
        <Button
          variant="link"
          class="px-0 text-sm leading-none font-semibold"
          @click="emit('open-toolkits')"
        >
          Team toolkits
        </Button>
        <Button
          variant="link"
          class="px-0 text-sm leading-none font-semibold"
          @click="emit('open-sessions')"
        >
          Completed Sessions
        </Button>
        <Button
          variant="link"
          class="px-0 text-sm leading-none font-semibold"
          @click="emit('open-paused')"
        >
          Paused Sessions
        </Button>
      </CardAction>
    </CardHeader>
    <CardContent>
      <FieldGroup>
        <Field :data-invalid="Boolean(errors.toolkitId) || undefined">
          <FieldLabel for="session-toolkit">Toolkit</FieldLabel>
          <NativeSelect
            id="session-toolkit"
            class="w-full"
            :model-value="toolkitId ?? ''"
            :disabled="toolkitLocked"
            :aria-invalid="Boolean(errors.toolkitId) || undefined"
            aria-label="Current toolkit"
            @update:model-value="onToolkitChange"
          >
            <NativeSelectOption value="">Select a toolkit</NativeSelectOption>
            <NativeSelectOption
              v-for="toolkit in startableToolkits"
              :key="toolkit.id"
              :value="toolkit.id"
            >
              {{ toolkit.name }}
            </NativeSelectOption>
          </NativeSelect>
          <FieldError :errors="fieldErrors(errors.toolkitId)" />
        </Field>

        <Field :data-invalid="Boolean(errors.subtaskId) || undefined">
          <FieldLabel for="session-subtask">
            Subtask
            <span v-if="!subtaskRequired" class="font-normal text-muted-foreground">(optional)</span>
          </FieldLabel>
          <NativeSelect
            id="session-subtask"
            class="w-full"
            :model-value="subtaskId"
            :disabled="disabled"
            :aria-invalid="Boolean(errors.subtaskId) || undefined"
            @update:model-value="emit('update:subtaskId', String($event ?? ''))"
          >
            <NativeSelectOption value="">Select a subtask</NativeSelectOption>
            <NativeSelectOption
              v-for="item in subtaskOptions"
              :key="item.id"
              :value="item.id"
            >
              {{ item.name }}
            </NativeSelectOption>
          </NativeSelect>
          <FieldError :errors="fieldErrors(errors.subtaskId)" />
        </Field>

        <Field :data-invalid="Boolean(errors.processedVolume) || undefined">
          <FieldLabel for="session-volume">Volume</FieldLabel>
          <NumberFieldControl
            id="session-volume"
            class="text-sm"
            :min="1"
            :decimals="0"
            :step="1"
            :disabled="disabled"
            :invalid="Boolean(errors.processedVolume)"
            placeholder="e.g. 12"
            :model-value="processedVolume === '' || processedVolume == null ? null : Number(processedVolume)"
            @update:model-value="emit('update:processedVolume', $event ?? '')"
          />
          <FieldError :errors="fieldErrors(errors.processedVolume)" />
        </Field>

        <Field :data-invalid="Boolean(errors.reference) || undefined">
          <FieldLabel for="session-reference">Reference</FieldLabel>
          <Input
            id="session-reference"
            class="text-sm"
            :model-value="reference"
            :disabled="disabled"
            placeholder="Invoice / case ID"
            :aria-invalid="Boolean(errors.reference) || undefined"
            @update:model-value="emit('update:reference', String($event))"
          />
          <FieldError :errors="fieldErrors(errors.reference)" />
        </Field>

        <Field :data-invalid="Boolean(errors.remarks) || undefined">
          <FieldLabel for="session-remarks">Remarks</FieldLabel>
          <Textarea
            id="session-remarks"
            :model-value="remarks"
            :disabled="disabled"
            placeholder="Optional note for this timing session"
            :aria-invalid="Boolean(errors.remarks) || undefined"
            @update:model-value="emit('update:remarks', String($event))"
          />
          <FieldError :errors="fieldErrors(errors.remarks)" />
        </Field>
      </FieldGroup>
    </CardContent>
  </Card>
</template>
