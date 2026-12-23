<script setup lang="ts">
import { TriangleAlert } from '@lucide/vue'
import { toTypedSchema } from '@vee-validate/zod'
import { computed, ref, watch } from 'vue'
import { useForm } from 'vee-validate'
import { useRouter } from 'vue-router'
import { toast } from 'vue-sonner'

import { queryClient } from '@/api/query-client'
import { useSessionStore } from '@/auth/session'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import ListLoading from '@/components/ListLoading.vue'
import TabStrip from '@/components/TabStrip.vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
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

import { useCreateDelegation, useRevokeDelegation } from '../api/mutations'
import { useGrantedDelegationsQuery, useOwnSeatsQuery, useReceivedDelegationsQuery } from '../api/queries'
import {
  emptyGrantDelegationForm,
  grantDelegationSchema,
  toCreateDelegationRequest,
} from '../schemas/grantDelegation'
import { delegationPeriodLabel, isOpenDelegation, positionCoverageLabel, type Delegation } from '../types'
import DelegateSelect from './DelegateSelect.vue'
import TeamAssignments from './TeamAssignments.vue'

const session = useSessionStore()
const showOwnGrant = computed(() => session.canManageDelegation)
const contextTimeZone = useContextTimeZone()
const router = useRouter()
const grantedQuery = useGrantedDelegationsQuery(() => session.canViewDelegation)
const seatsQuery = useOwnSeatsQuery(() => showOwnGrant.value)
const receivedQuery = useReceivedDelegationsQuery()
const isIncomingDelegate = computed(() =>
  (receivedQuery.data.value ?? []).some(isOpenDelegation),
)
const canGrant = computed(() => showOwnGrant.value && !isIncomingDelegate.value)
const createDelegation = useCreateDelegation()
const revokeDelegation = useRevokeDelegation()
const { defineField, errors, handleSubmit, resetForm } = useForm({
  validationSchema: computed(() =>
    toTypedSchema(grantDelegationSchema(contextTimeZone.value, session.ccgid)),
  ),
  initialValues: emptyGrantDelegationForm(),
  validateOnMount: false,
})
const [delegateCcgids] = defineField('delegateCcgids')
const [validFrom] = defineField('validFrom')
const [validUntil] = defineField('validUntil')
const revokeOpen = ref(false)
const revokeTarget = ref<Delegation | null>(null)

const grantedLoading = computed(
  () => grantedQuery.isPending.value && !grantedQuery.data.value,
)
const receivedLoading = computed(
  () => receivedQuery.isPending.value && !receivedQuery.data.value,
)
const historyLoading = computed(() => grantedLoading.value || receivedLoading.value)

const seatsLoading = computed(
  () => seatsQuery.isPending.value && seatsQuery.data.value == null,
)
const seatOptions = computed(() =>
  (seatsQuery.data.value ?? []).map((position) => ({
    id: position.positionId,
    roles: position.roles,
    occupantName: position.occupantName,
  })),
)
const ownPositionsLabel = computed(() => seatOptions.value.map((seat) => seat.id).join('; '))
const grantedOpen = computed(() => (grantedQuery.data.value ?? []).filter(isOpenDelegation))
const grantedHistory = computed(() =>
  (grantedQuery.data.value ?? []).filter((row) => !isOpenDelegation(row)),
)
const receivedOpen = computed(() =>
  (receivedQuery.data.value ?? []).filter((row) => row.status === 'ACTIVE'),
)
const receivedHistory = computed(() =>
  (receivedQuery.data.value ?? []).filter((row) => !isOpenDelegation(row)),
)
const history = computed(() =>
  [...grantedHistory.value, ...receivedHistory.value].sort((a, b) =>
    (b.endedAt ?? b.createdAt).localeCompare(a.endedAt ?? a.createdAt),
  ),
)

function seatBlockMessage() {
  if (seatsLoading.value) return 'Positions are still loading.'
  if (!seatsQuery.isError.value && !seatOptions.value.length) return 'You have no position to delegate.'
  return ''
}

function notifySeatBlock() {
  const blocked = seatBlockMessage()
  if (blocked) toast.warning(blocked)
}

watch(
  () => seatsQuery.isError.value && showOwnGrant.value,
  (isError) => {
    if (!isError) return
    toast.error(
      seatsQuery.error.value instanceof Error
        ? seatsQuery.error.value.message
        : 'Could not load positions.',
    )
  },
)

const grant = handleSubmit(async (formValues) => {
  if (seatsQuery.isError.value) {
    toast.error(
      seatsQuery.error.value instanceof Error
        ? seatsQuery.error.value.message
        : 'Could not load positions.',
    )
    return
  }
  if (seatBlockMessage()) return
  if (!canGrant.value) {
    toast.error('You cannot delegate a position while you are a delegate for someone else.')
    return
  }
  try {
    await createDelegation.mutateAsync(toCreateDelegationRequest(formValues, contextTimeZone.value))
    resetForm({ values: emptyGrantDelegationForm() })
    toast.success('Delegation granted.')
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Could not grant delegation.')
  }
}, ({ errors: submitErrors }) => {
  const message = formErrorText(submitErrors)
  if (message) toast.warning(message)
})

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
    toast.error(error instanceof Error ? error.message : 'Could not revoke delegation.')
  }
}

async function switchIdentity(id: string) {
  await session.actAs(id)
  queryClient.clear()
  await router.push(session.homePath)
}

function statusLabel(status: string) {
  return status.charAt(0) + status.slice(1).toLowerCase()
}

type TabKey = 'granted' | 'assignments' | 'received' | 'history'

const tabs = computed(() => {
  const items: { key: TabKey; label: string }[] = []
  if (session.canViewDelegation) {
    items.push({ key: 'granted', label: 'My delegates' })
  }
  if (session.canManageTeamDelegation) {
    items.push({ key: 'assignments', label: 'Assign delegates' })
  }
  items.push({ key: 'received', label: 'Delegate for' }, { key: 'history', label: 'History' })
  return items
})

const activeTab = ref<TabKey>('received')
const tabTouched = ref(false)

watch(
  () => [session.canViewDelegation, session.canManageTeamDelegation] as const,
  ([canView, canAssignTeam]) => {
    if (tabTouched.value) {
      if (activeTab.value === 'granted' && !canView) activeTab.value = 'received'
      if (activeTab.value === 'assignments' && !canAssignTeam) {
        activeTab.value = canView ? 'granted' : 'received'
      }
      return
    }
    activeTab.value = canView ? 'granted' : 'received'
  },
  { immediate: true },
)

function selectTab(tab: TabKey) {
  tabTouched.value = true
  activeTab.value = tab
}
</script>

<template>
  <div class="grid gap-4">
    <TabStrip :tabs="tabs" :model-value="activeTab" @update:model-value="selectTab" />

    <div
      v-if="activeTab === 'granted' && session.canViewDelegation"
      class="grid grid-cols-1 items-start gap-4"
      :class="showOwnGrant ? 'lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]' : ''"
    >
      <Card v-if="showOwnGrant">
        <CardHeader>
          <CardTitle>Grant access</CardTitle>
          <CardDescription>
            Delegate access for one or more positions assigned to you. Choose anyone in your
            Center. Delegating a position grants access to all roles associated with that position.
            Delegated access cannot be delegated again to another user.
          </CardDescription>
        </CardHeader>
        <CardContent class="grid gap-4">
          <Alert v-if="isIncomingDelegate" variant="warning">
            <TriangleAlert />
            <AlertTitle>Granting is blocked</AlertTitle>
            <AlertDescription>
              You cannot delegate a position while you are a delegate for someone else.
            </AlertDescription>
          </Alert>
          <form v-else class="grid gap-4" @submit.prevent="grant">
            <p v-if="ownPositionsLabel" class="text-xs text-muted-foreground">
              Delegating {{ ownPositionsLabel }}
            </p>
            <FieldGroup>
              <Field :data-invalid="Boolean(errors.delegateCcgids) || undefined">
                <FieldLabel>Delegates</FieldLabel>
                <DelegateSelect
                  v-model:many="delegateCcgids"
                  multiple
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
            <Button type="submit" :loading="createDelegation.isPending.value" @click="notifySeatBlock">
              Grant access
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>My delegates</CardTitle>
          <CardDescription>
            {{
              session.canManageDelegation
                ? 'View active delegations. Select "Revoke" to end a delegation immediately.'
                : 'View who currently has delegated access to your position.'
            }}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ListLoading v-if="grantedLoading" />
          <div v-else class="min-w-0 overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Delegate</TableHead>
                  <TableHead>Period</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Operator</TableHead>
                  <TableHead>Operated at</TableHead>
                  <TableHead v-if="session.canManageDelegation" class="w-28" />
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow v-for="row in grantedOpen" :key="row.id">
                  <TableCell>
                    <div class="font-medium">{{ row.delegateName || row.delegateCcgid }}</div>
                    <div class="font-mono text-xs text-muted-foreground">{{ row.delegateCcgid }}</div>
                  </TableCell>
                  <TableCell class="text-sm">
                    {{ delegationPeriodLabel(row) }}
                  </TableCell>
                  <TableCell>
                    <StatusBadge :status="statusLabel(row.status)" />
                  </TableCell>
                  <TableCell>
                    <div class="font-medium">{{ row.assignedByName || row.assignedByCcgid || '—' }}</div>
                    <div v-if="row.assignedByCcgid" class="font-mono text-xs text-muted-foreground">
                      {{ row.assignedByCcgid }}
                    </div>
                  </TableCell>
                  <TableCell class="text-sm">
                    {{ formatInstantForCenter(row.createdAt, row.delegatorCenter) }}
                  </TableCell>
                  <TableCell v-if="session.canManageDelegation" class="text-right">
                    <Button type="button" variant="destructive" size="sm" @click="requestRevoke(row)">
                      Revoke
                    </Button>
                  </TableCell>
                </TableRow>
                <TableRow v-if="!grantedOpen.length">
                  <TableCell :colspan="session.canManageDelegation ? 6 : 5" class="h-20 text-center text-muted-foreground">
                    No one can act for you right now.
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>

    <TeamAssignments v-else-if="activeTab === 'assignments' && session.canManageTeamDelegation" />

    <Card v-else-if="activeTab === 'received'">
      <CardHeader>
        <CardTitle>Delegate for</CardTitle>
        <CardDescription>
          View the people and positions for which you have delegated access. You remain signed in
          under your own account while acting on their behalf.
        </CardDescription>
      </CardHeader>
        <CardContent>
        <ListLoading v-if="receivedLoading" />
        <div v-else class="min-w-0 overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Delegation</TableHead>
                <TableHead>Period</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Operator</TableHead>
                <TableHead>Operated at</TableHead>
                <TableHead class="w-36" />
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow v-for="row in receivedOpen" :key="row.id">
                <TableCell>
                  <div class="font-medium">{{ positionCoverageLabel(row) }}</div>
                  <div v-if="!row.subjectPositionId" class="font-mono text-xs text-muted-foreground">
                    {{ row.delegatorCcgid }}
                  </div>
                </TableCell>
                <TableCell class="text-sm">
                  {{ delegationPeriodLabel(row) }}
                </TableCell>
                <TableCell>
                  <StatusBadge :status="statusLabel(row.status)" />
                </TableCell>
                <TableCell>
                  <div class="font-medium">{{ row.assignedByName || row.assignedByCcgid || '—' }}</div>
                  <div v-if="row.assignedByCcgid" class="font-mono text-xs text-muted-foreground">
                    {{ row.assignedByCcgid }}
                  </div>
                </TableCell>
                <TableCell class="text-sm">
                  {{ formatInstantForCenter(row.createdAt, row.delegatorCenter) }}
                </TableCell>
                <TableCell class="text-right">
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    class="h-auto px-0"
                    @click="switchIdentity(row.id)"
                  >
                    Delegate for {{ positionCoverageLabel(row) }}
                  </Button>
                </TableCell>
              </TableRow>
              <TableRow v-if="!receivedOpen.length">
                  <TableCell colspan="6" class="h-20 text-center text-muted-foreground">
                  Nobody has made you a delegate.
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>

    <Card v-else-if="activeTab === 'history'">
      <CardHeader>
        <CardTitle>History</CardTitle>
        <CardDescription>
          View expired or revoked delegations. Actions completed during the delegation remain
          recorded in the document history.
        </CardDescription>
      </CardHeader>
        <CardContent>
        <ListLoading v-if="historyLoading" />
        <div v-else class="min-w-0 overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Delegator</TableHead>
                <TableHead>Delegate</TableHead>
                <TableHead>Period</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Ended</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow v-for="row in history" :key="row.id">
                <TableCell>{{ row.delegatorName || row.delegatorCcgid }}</TableCell>
                <TableCell>{{ row.delegateName || row.delegateCcgid }}</TableCell>
                <TableCell class="text-sm">
                  {{ delegationPeriodLabel(row) }}
                </TableCell>
                <TableCell>
                  <StatusBadge :status="statusLabel(row.status)" />
                </TableCell>
                <TableCell>{{ formatInstantForCenter(row.endedAt, row.delegatorCenter) }}</TableCell>
              </TableRow>
              <TableRow v-if="!history.length">
                <TableCell colspan="5" class="h-20 text-center text-muted-foreground">
                  No ended delegations yet.
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>

    <ConfirmDialog
      v-model:open="revokeOpen"
      title="Revoke delegation"
      :description="revokeTarget
        ? `${revokeTarget.delegateName || revokeTarget.delegateCcgid} will lose access immediately.`
        : ''"
      confirm-label="Revoke"
      :pending="revokeDelegation.isPending.value"
      @confirm="onRevoke"
    />
  </div>
</template>
