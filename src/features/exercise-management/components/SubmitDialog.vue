<script setup lang="ts">
import { toTypedSchema } from '@vee-validate/zod'
import { computed, ref, watch } from 'vue'
import { useForm } from 'vee-validate'
import { toast } from 'vue-sonner'

import { TriangleAlert } from '@lucide/vue'

import { toastProblem } from '@/api/problemSeverity'
import DetailTable from '@/components/DetailTable.vue'
import ListLoading from '@/components/ListLoading.vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

import TimesheetAlignmentAlert from '@/features/timesheet-alignment/components/TimesheetAlignmentAlert.vue'
import { ownerViaLabel } from '@/lib/auditActor'
import { randomId } from '@/lib/randomId'

import { useExerciseMutations } from '../api/mutations'
import { useSubmitPreviewQuery } from '../api/queries'
import {
  emptySubmitRemarks,
  submitRemarksRequiredSchema,
  submitRemarksSchema,
} from '../schemas/submitRemarks'
import type { SubmittedDetails } from '../types'
import ValidationFindingsTable from './ValidationFindingsTable.vue'

const open = defineModel<boolean>('open', { default: false })

const props = defineProps<{
  exerciseId: string
  frozenDeliveryHc?: number | string | null
  frozenSyncDate?: string | null
}>()

const emit = defineEmits<{
  submitted: [details: SubmittedDetails]
}>()

const { submit } = useExerciseMutations()
const { defineField, errors, handleSubmit, resetForm, setFieldError } = useForm({
  validationSchema: toTypedSchema(submitRemarksSchema),
  initialValues: emptySubmitRemarks(),
  validateOnMount: false,
})
const [remarks] = defineField('remarks')
const previewQuery = useSubmitPreviewQuery(
  () => props.exerciseId,
  open,
)
const preview = computed(() => previewQuery.data.value ?? null)
const loading = computed(() => previewQuery.isPending.value && !previewQuery.data.value)

const remarksRequired = computed(() => preview.value?.remarksRequired ?? false)
const submitBlocked = computed(() => preview.value?.submitBlocked ?? false)
const submitting = computed(() => submit.isPending.value)
const submitError = ref('')

watch(open, (value) => {
  submitError.value = ''
  if (!value) return
  resetForm({ values: emptySubmitRemarks() })
})

watch(
  [open, () => previewQuery.isError.value, () => previewQuery.isFetching.value],
  ([isOpen, isError, isFetching]) => {
    if (!isOpen || !isError || isFetching) return
    toastProblem(previewQuery.error.value, 'Submit preview failed.')
    open.value = false
  },
)

const submitNow = handleSubmit(async (values) => {
  if (submitBlocked.value) {
    submitError.value = 'Resolve severe checks before submitting.'
    return
  }
  if (remarksRequired.value) {
    const required = submitRemarksRequiredSchema().safeParse(values)
    if (!required.success) {
      setFieldError(
        'remarks',
        required.error.issues[0]?.message ??
          'Remarks are required when warning checks fail.',
      )
      return
    }
  }
  try {
    const key = randomId()
    const details = await submit.mutateAsync({
      id: props.exerciseId,
      body: {
        remarks: values.remarks.trim() || null,
        requestId: key,
      },
      idempotencyKey: key,
    })
    emit('submitted', details)
    open.value = false
    toast.success('Submitted for validation. Awaiting Manager approval.')
  } catch (error) {
    toastProblem(error, 'Submit failed.')
  }
})

function onSubmitClick() {
  if (loading.value) {
    submitError.value = 'Validation is still loading.'
    return
  }
  if (submitBlocked.value) {
    submitError.value = 'Resolve severe checks before submitting.'
    return
  }
  submitError.value = ''
  void submitNow()
}

function validationSummary(): string {
  if (submitBlocked.value) return 'Severe checks failed — submit is blocked'
  if (remarksRequired.value) return 'Warning checks failed — remarks required'
  return 'Ready to submit'
}

function handlerLabel() {
  const path = preview.value
  return (
    ownerViaLabel(path?.nextHandler)
    || [path?.nextHandlerName, path?.nextHandlerCcgid]
      .filter((part) => Boolean(part && String(part).trim()))
      .join(' · ')
  )
}

const vacantHandler = computed(() => {
  const position = preview.value?.nextPositionId?.trim()
  return Boolean(position) && !handlerLabel()
})

const submissionPathRows = computed(() => {
  const path = preview.value
  return [
    { label: 'Next step', value: path?.nextStep || 'Manager Review' },
    { label: 'Position', value: path?.nextPositionId || '—' },
    { label: 'Handler', value: handlerLabel() || '—' },
  ]
})
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent
      class="flex max-h-[88vh] w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl"
    >
      <DialogHeader class="mx-0 mt-0 shrink-0 rounded-none px-6 py-4">
        <DialogTitle>Submit For Validation</DialogTitle>
        <DialogDescription>
          This will send the Official Scenario to Manager Review and lock the exercise.
          You cannot edit it until it is returned. Warning checks require remarks.
          Severe checks block submit.
        </DialogDescription>
      </DialogHeader>

      <div class="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        <div v-if="loading" class="rounded-lg border bg-card p-4">
          <ListLoading />
        </div>
        <div v-else class="rounded-lg border bg-card p-4">
          <TimesheetAlignmentAlert
            class="mb-4"
            audience="submit"
            :alignment="preview?.timesheetAlignment"
            :frozen-delivery-hc="frozenDeliveryHc"
            :frozen-sync-date="frozenSyncDate"
          />
          <div>
            <div class="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Submission path
            </div>
            <DetailTable :rows="submissionPathRows" />
            <Alert v-if="vacantHandler" variant="warning" class="mt-3">
              <TriangleAlert />
              <AlertTitle>No one is assigned to this position</AlertTitle>
              <AlertDescription>
                You can still submit. The review stays on this position until a Domain Head or
                Local Transformation Head assigns a delegate.
              </AlertDescription>
            </Alert>
          </div>

          <div class="mt-4">
            <div class="mb-2 flex items-baseline justify-between gap-2">
              <div class="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Pre-submit Validation
              </div>
              <span class="text-xs text-muted-foreground">
                {{ validationSummary() }}
              </span>
            </div>
            <ValidationFindingsTable :findings="preview?.findings ?? []" />
          </div>

          <div class="mt-4 grid gap-1.5">
            <Label for="submit-remarks">
              Submission remarks{{ remarksRequired && !submitBlocked ? ' *' : '' }}
            </Label>
            <p class="text-xs text-muted-foreground">
              {{
                remarksRequired
                  ? 'Required because at least one warning check failed.'
                  : 'Optional context for the Manager reviewer.'
              }}
            </p>
            <Textarea
              id="submit-remarks"
              v-model="remarks"
              rows="3"
              :aria-invalid="Boolean(errors.remarks)"
            />
            <p v-if="errors.remarks" class="text-xs text-destructive">{{ errors.remarks }}</p>
          </div>
        </div>
      </div>

      <DialogFooter class="mx-0 mt-0 mb-0 shrink-0 rounded-none px-5 py-3">
        <p v-if="submitError" class="mr-auto text-xs text-destructive">{{ submitError }}</p>
        <Button variant="outline" :disabled="submitting" @click="open = false">Cancel</Button>
        <Button :loading="submitting" @click="onSubmitClick">
          {{ submitting ? 'Submitting…' : 'Confirm Submit' }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
