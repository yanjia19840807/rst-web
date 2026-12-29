<script setup lang="ts">
import { toTypedSchema } from '@vee-validate/zod'
import { computed, ref, watch } from 'vue'
import { useForm } from 'vee-validate'
import { toast } from 'vue-sonner'

import DetailTable from '@/components/DetailTable.vue'
import TableTextLink from '@/components/TableTextLink.vue'
import { Button } from '@/components/ui/button'
import { NumberFieldControl } from '@/components/ui/number-field'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { fieldErrors } from '@/lib/fieldErrors'
import { FieldUnit, withUnit } from '../../fieldUnits'
import { formErrorText } from '../../formErrorText'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'

import { useExerciseAssociatedDataMutations } from '../../api/mutations'
import {
  emptyManualMedian,
  manualMedianSchema,
  type ManualMedianValues,
} from '../../schemas/manualMedian'
import type { CycleTimeBaselineFile, ManualBaselineRequest } from '../../types'

const props = defineProps<{
  exerciseId: string
  medianSourceLabel?: string
  medianSeconds?: string
  reason?: string
  files?: CycleTimeBaselineFile[]
  readOnly?: boolean
}>()

const { uploadCycleTimeSupportFile } = useExerciseAssociatedDataMutations()
const { defineField, errors, resetForm, validate, values } = useForm<ManualMedianValues>({
  validationSchema: toTypedSchema(manualMedianSchema),
  initialValues: emptyManualMedian(),
  validateOnMount: false,
})
const [medianSeconds] = defineField('medianSeconds')
const [reason] = defineField('reason')

const draftFiles = ref<CycleTimeBaselineFile[]>([])
const uploading = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)

watch(
  () => [props.medianSeconds, props.reason, props.files] as const,
  ([median, reasonValue, files]) => {
    resetForm({
      values: {
        medianSeconds: median?.trim() ? Number(median) : null,
        reason: reasonValue?.trim() || '',
      },
    })
    draftFiles.value = [...(files ?? [])]
  },
  { immediate: true },
)

function formatSize(bytes: number | null | undefined) {
  if (bytes == null || !Number.isFinite(bytes)) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

async function onPickFiles(event: Event) {
  const input = event.target as HTMLInputElement
  const picked = Array.from(input.files ?? [])
  input.value = ''
  if (!picked.length || props.readOnly || uploading.value) return

  uploading.value = true
  try {
    for (const file of picked) {
      const uploaded = await uploadCycleTimeSupportFile.mutateAsync({
        exerciseId: props.exerciseId,
        file,
      })
      draftFiles.value = [...draftFiles.value, uploaded]
    }
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Could not upload support file.')
  } finally {
    uploading.value = false
  }
}

function removeFile(id: string) {
  if (props.readOnly) return
  draftFiles.value = draftFiles.value.filter((file) => file.id !== id)
}

async function toRequest(): Promise<ManualBaselineRequest | null> {
  const result = await validate()
  if (!result.valid) {
    const message = formErrorText(result.errors)
    if (message) toast.warning(message)
    return null
  }
  if (!draftFiles.value.length) {
    toast.warning('At least one support file is required.')
    return null
  }
  return {
    medianSeconds: Number(values.medianSeconds),
    manualReason: String(values.reason).trim(),
    fileArtifactIds: draftFiles.value.map((file) => file.id),
  }
}

defineExpose({ toRequest })

const medianLabel = computed(() =>
  values.medianSeconds != null && Number.isFinite(Number(values.medianSeconds))
    ? Number(values.medianSeconds).toFixed(2)
    : '—',
)

const reasonLabel = computed(() => String(values.reason ?? '').trim() || '—')

const readOnlyRows = computed(() => [
  { label: 'Median source', value: props.medianSourceLabel || 'Manual median input' },
  {
    label: withUnit('Manual median cycle time', FieldUnit.seconds),
    value: medianLabel.value,
  },
  { key: 'reason', label: 'Reason for override', value: reasonLabel.value },
  { key: 'files', label: 'Support files', value: '' },
])
</script>

<template>
  <section class="rounded-lg border bg-card p-4">
    <div class="grid gap-4">
      <template v-if="readOnly">
        <DetailTable :rows="readOnlyRows">
          <template #reason>
            <span class="whitespace-pre-wrap">{{ reasonLabel }}</span>
          </template>
          <template #files>
            <span v-if="!draftFiles.length">—</span>
            <span v-else class="inline-flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <a
                v-for="file in draftFiles"
                :key="file.id"
                class="font-medium text-primary underline-offset-2 hover:underline"
                :href="file.webUrl || '#'"
                target="_blank"
                rel="noopener noreferrer"
                :download="file.fileName"
              >
                {{ file.fileName }}
              </a>
            </span>
          </template>
        </DetailTable>
      </template>
      <template v-else>
        <FieldGroup>
          <Field :data-invalid="Boolean(errors.medianSeconds) || undefined">
            <FieldLabel for="manual-median-seconds">Manual median cycle time (s)</FieldLabel>
            <NumberFieldControl
              id="manual-median-seconds"
              v-model="medianSeconds"
              :min="0"
              :invalid="Boolean(errors.medianSeconds)"
            />
            <FieldError :errors="fieldErrors(errors.medianSeconds)" />
          </Field>

          <Field :data-invalid="Boolean(errors.reason) || undefined">
            <FieldLabel for="manual-median-reason">Reason for override</FieldLabel>
            <Textarea
              id="manual-median-reason"
              v-model="reason"
              rows="4"
              placeholder="Explain why the system median is not used for this exercise."
              :aria-invalid="Boolean(errors.reason) || undefined"
            />
            <FieldError :errors="fieldErrors(errors.reason)" />
          </Field>
        </FieldGroup>
      </template>

      <div v-if="!readOnly" class="space-y-2.5">
        <div class="flex items-start justify-between gap-3">
          <div>
            <div class="text-sm font-semibold">Support files</div>
            <p class="mt-0.5 text-xs text-muted-foreground">
              Required evidence for the manual median. Files are locked with the exercise on
              submission.
            </p>
          </div>
          <template v-if="!readOnly">
            <input
              ref="fileInput"
              type="file"
              class="hidden"
              multiple
              @change="onPickFiles"
            />
            <Button
              type="button"
              variant="ghost"
              :disabled="uploading"
              @click="fileInput?.click()"
            >
              {{ uploading ? 'Uploading…' : 'Add file' }}
            </Button>
          </template>
        </div>

        <div
          v-if="!draftFiles.length"
          class="rounded-md border border-dashed px-4 py-8 text-center text-sm text-muted-foreground"
        >
          No support files yet.{{ readOnly ? '' : ' Click Add file to upload evidence.' }}
        </div>

        <div v-else class="min-w-0 overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>File name</TableHead>
                <TableHead class="text-right">Size</TableHead>
                <TableHead>Status</TableHead>
                <TableHead v-if="!readOnly" class="w-[100px]">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow v-for="file in draftFiles" :key="file.id">
                <TableCell class="max-w-xs font-medium">
                  <span class="block truncate" :title="file.fileName">{{ file.fileName }}</span>
                </TableCell>
                <TableCell class="text-right">
                  {{ formatSize(file.sizeBytes) }}
                </TableCell>
                <TableCell>Uploaded</TableCell>
                <TableCell v-if="!readOnly">
                  <TableTextLink destructive @click="removeFile(file.id)">Remove</TableTextLink>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  </section>
</template>
