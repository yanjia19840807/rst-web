<script setup lang="ts">
import { toTypedSchema } from '@vee-validate/zod'
import { computed, ref } from 'vue'
import { useForm } from 'vee-validate'
import { toast } from 'vue-sonner'

import ConfirmDialog from '@/components/ConfirmDialog.vue'
import ListLoading from '@/components/ListLoading.vue'
import PositionPicker from '@/components/PositionPicker.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { DatePicker } from '@/components/ui/date-picker'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { fieldErrors } from '@/lib/fieldErrors'
import { formErrorText } from '@/lib/formErrorText'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useContextTimeZone } from '@/composables/useContextTimeZone'
import { formatInstantForCenter } from '@/lib/datetime'

import { useAssignDelegation, useRevokeDelegation } from '../api/mutations'
import { usePositionAssignmentsQuery } from '../api/queries'
import {
  assignCoverageSchema,
  emptyAssignCoverageForm,
  toAssignCoverageRequest,
} from '../schemas/grantDelegation'
import { delegablePositions, delegationPeriodLabel, type Delegation } from '../types'
import DelegateSelect from './DelegateSelect.vue'

const contextTimeZone = useContextTimeZone()
const assignmentsQuery = usePositionAssignmentsQuery()
const assignDelegation = useAssignDelegation()
const revokeDelegation = useRevokeDelegation()

const positions = computed(() => assignmentsQuery.data.value ?? [])
const selectablePositions = computed(() => delegablePositions(positions.value))
const occupantByPosition = computed(() =>
  Object.fromEntries(positions.value.map((position) => [position.positionId, position.occupantCcgid])),
)

const { defineField, errors, handleSubmit, resetForm } = useForm({
  validationSchema: computed(() =>
    toTypedSchema(assignCoverageSchema(contextTimeZone.value, occupantByPosition.value)),
  ),
  initialValues: emptyAssignCoverageForm(),
  validateOnMount: false,
})
const [positionId] = defineField('positionId')
const [delegateCcgids] = defineField('delegateCcgids')
const [validFrom] = defineField('validFrom')
const [validUntil] = defineField('validUntil')
const revokeOpen = ref(false)
const revokeTarget = ref<Delegation | null>(null)
const positionAvailabilityError = ref('')

const loading = computed(() => assignmentsQuery.isPending.value && !assignmentsQuery.data.value)
const positionOptions = computed(() =>
  selectablePositions.value.map((position) => ({
    id: position.positionId,
    roles: position.roles,
    occupantName: position.occupantName,
  })),
)
const coverageRows = computed(() => positions.value.flatMap((position) => position.delegations))
const bundledPositions = computed(() => {
  const selected = selectablePositions.value.find((position) => position.positionId === positionId.value)
  if (!selected?.occupantCcgid) return selected ? [selected] : []
  const occupant = selected.occupantCcgid.trim().toUpperCase()
  return selectablePositions.value.filter(
    (position) => position.occupantCcgid?.trim().toUpperCase() === occupant,
  )
})
const bundledPositionsLabel = computed(() =>
  bundledPositions.value.map((position) => position.positionId).join('; '),
)

function operator(row: Delegation) {
  return row.assignedByName || row.assignedByCcgid || '—'
}

const submitAssign = handleSubmit(async (formValues) => {
  try {
    await assignDelegation.mutateAsync(
      toAssignCoverageRequest(formValues, contextTimeZone.value),
    )
    resetForm({ values: emptyAssignCoverageForm() })
    toast.success('Position delegated.')
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Could not delegate the position.')
  }
}, ({ errors: submitErrors }) => {
  const message = formErrorText(submitErrors)
  if (message) toast.warning(message)
})

function onAssignSubmit() {
  if (!positionOptions.value.length) {
    positionAvailabilityError.value = 'You have no position to delegate.'
    return
  }
  positionAvailabilityError.value = ''
  void submitAssign()
}

function requestRevoke(row: Delegation) {
  revokeTarget.value = row
  revokeOpen.value = true
}

async function onRevoke() {
  const target = revokeTarget.value
  if (!target) return
  try {
    await revokeDelegation.mutateAsync(target.id)
    revokeOpen.value = false
    revokeTarget.value = null
    toast.success('Delegation revoked.')
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Could not revoke the delegation.')
  }
}
</script>

<template>
  <ListLoading v-if="loading" />
  <div v-else class="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
    <Card>
      <CardHeader>
        <CardTitle>Delegate a position</CardTitle>
        <CardDescription>
          Select a person and the relevant position to delegate. The delegation includes all roles
          associated with the selected position.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form class="grid gap-4" @submit.prevent="onAssignSubmit">
          <FieldGroup>
            <Field :data-invalid="Boolean(errors.positionId || positionAvailabilityError) || undefined">
              <FieldLabel>Position</FieldLabel>
              <PositionPicker
                v-model="positionId"
                :items="positionOptions"
                :invalid="Boolean(errors.positionId || positionAvailabilityError)"
                empty-text="No positions you can delegate"
              />
              <FieldError :errors="fieldErrors(positionAvailabilityError || errors.positionId)" />
              <FieldDescription v-if="!positionAvailabilityError && !errors.positionId && bundledPositions.length > 1 && bundledPositionsLabel">
                Also covering {{ bundledPositionsLabel }}
              </FieldDescription>
            </Field>
            <Field :data-invalid="Boolean(errors.delegateCcgids) || undefined">
              <FieldLabel>Delegates</FieldLabel>
              <DelegateSelect
                v-model:many="delegateCcgids"
                multiple
                scope="assignment"
                :invalid="Boolean(errors.delegateCcgids)"
              />
              <FieldError :errors="fieldErrors(errors.delegateCcgids)" />
            </Field>
            <Field :data-invalid="Boolean(errors.validFrom) || undefined">
              <FieldLabel>From</FieldLabel>
              <DatePicker
                v-model="validFrom"
                aria-label="Choose start date"
                placeholder="Optional"
                class="w-full"
                :invalid="Boolean(errors.validFrom)"
              />
              <FieldError :errors="fieldErrors(errors.validFrom)" />
            </Field>
            <Field :data-invalid="Boolean(errors.validUntil) || undefined">
              <FieldLabel>Until</FieldLabel>
              <DatePicker
                v-model="validUntil"
                aria-label="Choose end date"
                placeholder="Optional"
                class="w-full"
                :invalid="Boolean(errors.validUntil)"
              />
              <FieldError :errors="fieldErrors(errors.validUntil)" />
              <FieldDescription>Leave blank for ongoing access.</FieldDescription>
            </Field>
          </FieldGroup>
          <div>
            <Button type="submit" :loading="assignDelegation.isPending.value">
              Assign
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>

    <Card>
      <CardHeader>
        <CardTitle>Active Delegations</CardTitle>
        <CardDescription>
          View active delegations. Select "Revoke" to end a delegation immediately.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div class="min-w-0 overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Position</TableHead>
                <TableHead>Delegate</TableHead>
                <TableHead>Period</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Operator</TableHead>
                <TableHead>Operated at</TableHead>
                <TableHead class="w-28" />
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow v-for="row in coverageRows" :key="row.id">
                <TableCell>
                  <div class="font-medium">{{ row.subjectPositionId }}</div>
                </TableCell>
                <TableCell>
                  <div class="font-medium">{{ row.delegateName || row.delegateCcgid }}</div>
                  <div class="font-mono text-xs text-muted-foreground">{{ row.delegateCcgid }}</div>
                </TableCell>
                <TableCell class="text-sm">
                  {{ delegationPeriodLabel(row) }}
                </TableCell>
                <TableCell>
                  <StatusBadge :status="row.status.charAt(0) + row.status.slice(1).toLowerCase()" />
                </TableCell>
                <TableCell>
                  <div class="font-medium">{{ operator(row) }}</div>
                  <div v-if="row.assignedByCcgid" class="font-mono text-xs text-muted-foreground">
                    {{ row.assignedByCcgid }}
                  </div>
                </TableCell>
                <TableCell class="text-sm">
                  {{ formatInstantForCenter(row.createdAt, row.delegatorCenter) }}
                </TableCell>
                <TableCell class="text-right">
                  <Button type="button" variant="destructive" size="sm" @click="requestRevoke(row)">
                    Revoke
                  </Button>
                </TableCell>
              </TableRow>
              <TableRow v-if="!coverageRows.length">
                <TableCell colspan="7" class="h-20 text-center text-muted-foreground">
                  No position delegation yet.
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  </div>

  <ConfirmDialog
    v-model:open="revokeOpen"
    title="Revoke delegation"
    :description="revokeTarget
      ? `${revokeTarget.delegateName || revokeTarget.delegateCcgid} will lose this position immediately.`
      : ''"
    confirm-label="Revoke"
    :pending="revokeDelegation.isPending.value"
    @confirm="onRevoke"
  />
</template>
