<script setup lang="ts">
import { Info } from '@lucide/vue'
import { toTypedSchema } from '@vee-validate/zod'
import { computed, watch } from 'vue'
import { useForm } from 'vee-validate'
import { toast } from 'vue-sonner'

import { Alert, AlertDescription } from '@/components/ui/alert'
import DetailTable from '@/components/DetailTable.vue'
import InfoHint from '@/components/InfoHint.vue'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { NativeSelect } from '@/components/ui/native-select'
import { NumberFieldControl } from '@/components/ui/number-field'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatClock } from '@/components/ui/time-picker/clock'
import { TimePicker } from '@/components/ui/time-picker'

import { formErrorText } from '../../formErrorText'
import {
  emptyTeamSetupForm,
  teamSetupFormSchema,
  teamSetupToForm,
  toTeamSetupRequest,
  type TeamSetupFormValues,
} from '../../schemas/teamSetup'
import type { TeamSetup, TeamSetupRequest } from '../../types'
import { computeNetworkDays } from '../../workingDays'
import {
  DEFAULT_WEEKEND_CODE,
  WEEKEND_CODE_OPTIONS,
  weekendCodeLabel,
} from '../../weekendCodes'
import { FieldUnit, withUnit } from '../../fieldUnits'
import AdMetric from './AdMetric.vue'
import { AD_METRIC_HINTS } from './adMetricHints'
import { formatNumber } from './adTypes'

const props = withDefaults(
  defineProps<{
    modelValue: TeamSetup | null
    cycleTimeSeconds?: number | null
    supportFte?: number | null
    sizingMonth?: string | null
    readOnly?: boolean
    audience?: 'exercise' | 'toolkit'
  }>(),
  { audience: 'exercise' },
)

const showExerciseContext = computed(() => props.audience !== 'toolkit')

const { defineField, errors, resetForm, validate, values } = useForm<TeamSetupFormValues>({
  validationSchema: toTypedSchema(teamSetupFormSchema),
  initialValues: emptyTeamSetupForm(),
  validateOnMount: false,
})

const [agentsLt6m] = defineField('agentsLt6m')
const [agents6To24m] = defineField('agents6To24m')
const [agents24To48m] = defineField('agents24To48m')
const [agentsGt48m] = defineField('agentsGt48m')
const [paidLeaveDays] = defineField('paidLeaveDays')
const [otherLeaveDays] = defineField('otherLeaveDays')
const [weekendCode] = defineField('weekendCode')
const [availabilityRatio] = defineField('availabilityRatio')
const [automationRatio] = defineField('automationRatio')
const [maxOvertimeMinutes] = defineField('maxOvertimeMinutes')
const [slaType] = defineField('slaType')
const [slaTargetRatio] = defineField('slaTargetRatio')
const [slaTurnaroundHours] = defineField('slaTurnaroundHours')
const [slaStartTime] = defineField('slaStartTime')
const [slaEndTime] = defineField('slaEndTime')
const [weekendShiftHc] = defineField('weekendShiftHc')
const [skeletonRatio] = defineField('skeletonRatio')
defineField('slaWeekendEnabled')

watch(
  () => props.modelValue,
  (setup) => {
    resetForm({
      values: setup ? teamSetupToForm(setup) : emptyTeamSetupForm(),
    })
  },
  { immediate: true },
)

const draftTotalAgents = computed(() =>
  [values.agentsLt6m, values.agents6To24m, values.agents24To48m, values.agentsGt48m].reduce(
    (sum: number, value) => sum + (value ?? 0),
    0,
  ),
)

/** Live preview; Excel Input C10: (3·&lt;6m + 15·6–24m + 36·24–48m + 48·&gt;48m) / 12 / total. */
const draftAverageTenureYears = computed(() => {
  const total = draftTotalAgents.value
  if (total <= 0) return null
  const weightedMonths =
    (values.agentsLt6m ?? 0) * 3 +
    (values.agents6To24m ?? 0) * 15 +
    (values.agents24To48m ?? 0) * 36 +
    (values.agentsGt48m ?? 0) * 48
  return weightedMonths / 12 / total
})

/** Backend stores 0–1 ratios; UI edits 0–100 percent. */
function ratioToPercent(ratio: number | null): number | null {
  if (ratio == null) return null
  return Math.round(ratio * 10000) / 100
}

function percentToRatio(percent: number | null): number | null {
  if (percent == null) return null
  return Math.round(percent * 100) / 10000
}

function formatPercent(ratio: number | null): string {
  const percent = ratioToPercent(ratio)
  return percent == null ? '—' : formatNumber(percent, 2)
}

function percentModel(
  key: 'slaTargetRatio' | 'availabilityRatio' | 'skeletonRatio' | 'automationRatio',
) {
  return computed({
    get: () => ratioToPercent(values[key]),
    set: (value: number | null) => {
      const next = percentToRatio(value)
      if (key === 'slaTargetRatio') slaTargetRatio.value = next
      else if (key === 'availabilityRatio') availabilityRatio.value = next
      else if (key === 'skeletonRatio') skeletonRatio.value = next
      else automationRatio.value = next
    },
  })
}

const slaTargetPercent = percentModel('slaTargetRatio')
const availabilityPercent = percentModel('availabilityRatio')
const skeletonPercent = percentModel('skeletonRatio')
const automationPercent = percentModel('automationRatio')

/** Minutes (with fractional seconds) from HH:mm[:ss]; null when invalid/empty. */
function parseClockToMinutes(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(value.trim())
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  const seconds = Number(match[3] ?? 0)
  if (hours > 23 || minutes > 59 || seconds > 59) return null
  return hours * 60 + minutes + seconds / 60
}

/** Live: SLA end − start (overnight wraps +24h). Matches backend. */
const draftWorkingHoursPerDay = computed(() => {
  const start = parseClockToMinutes(values.slaStartTime)
  const end = parseClockToMinutes(values.slaEndTime)
  if (start == null || end == null) return null
  let minutes = end - start
  if (minutes <= 0) minutes += 24 * 60
  return Math.round((minutes / 60) * 1_000_000) / 1_000_000
})

/**
 * Live Excel C36: WorkingHrPerDay × AvailabilityRatio × 3600 / CycleTime.
 * Working hours is the SLA clock statistic, not a separate input.
 */
const draftDailyCapacityPerAgent = computed(() => {
  const hours = draftWorkingHoursPerDay.value
  const availability = values.availabilityRatio
  const cycleTime = props.cycleTimeSeconds != null ? Number(props.cycleTimeSeconds) : NaN
  if (hours == null || availability == null || !Number.isFinite(cycleTime) || cycleTime <= 0) {
    return null
  }
  return Math.round(((hours * availability * 3600) / cycleTime) * 1e6) / 1e6
})

/** NETWORKDAYS from Team Setup weekend code for the sizing year (no holidays). */
const workingDaysPerYear = computed(() => {
  const year = Number(String(props.sizingMonth ?? '').slice(0, 4))
  if (!Number.isFinite(year) || year < 1900) {
    return props.modelValue?.workingDaysPerYear ?? null
  }
  return computeNetworkDays(year, values.weekendCode, [])
})

/** Live: WorkingDays − paidLeave − otherLeave. Matches backend. */
const draftMaxCapacityDays = computed(() => {
  const workingDays = workingDaysPerYear.value
  if (workingDays == null) return null
  return workingDays - (values.paidLeaveDays ?? 0) - (values.otherLeaveDays ?? 0)
})

/** Live: maxCapacity / workingDays. Matches backend. */
const draftCapacityRatio = computed(() => {
  const workingDays = workingDaysPerYear.value
  const maxCapacity = draftMaxCapacityDays.value
  if (workingDays == null || maxCapacity == null || workingDays <= 0) return null
  return Math.round((maxCapacity / workingDays) * 1e8) / 1e8
})

function slaTypeLabel(value: string | null | undefined) {
  if (value === 'BUSINESS_HOURS') return 'Working Hours'
  if (value === 'CALENDAR_HOURS') return 'Calendar Hours'
  return value || '—'
}

function fieldErrors(message?: string) {
  return message ? [message] : undefined
}

const headcountRows = computed(() => [
  { label: withUnit('Agents <6 months', FieldUnit.hc), value: values.agentsLt6m },
  { label: withUnit('Agents 6–24 months', FieldUnit.hc), value: values.agents6To24m },
  { label: withUnit('Agents 24–48 months', FieldUnit.hc), value: values.agents24To48m },
  { label: withUnit('Agents >48 months', FieldUnit.hc), value: values.agentsGt48m },
  {
    label: withUnit('Total agents', FieldUnit.hc),
    value: formatNumber(draftTotalAgents.value, 2),
  },
  {
    label: withUnit('Average tenure', FieldUnit.years),
    value:
      draftAverageTenureYears.value != null
        ? formatNumber(draftAverageTenureYears.value, 1)
        : '—',
  },
])

const slaRows = computed(() => [
  { label: withUnit('SLA turntime', FieldUnit.hours), value: formatNumber(values.slaTurnaroundHours, 2) },
  { label: withUnit('SLA target', FieldUnit.percent), value: formatPercent(values.slaTargetRatio) },
  { label: 'SLA type', value: slaTypeLabel(values.slaType) },
  { label: 'Weekend code', value: weekendCodeLabel(values.weekendCode) },
  { label: 'SLA clock start', value: formatClock(values.slaStartTime) },
  { label: 'SLA clock end', value: formatClock(values.slaEndTime) },
  { label: withUnit('Availability ratio', FieldUnit.percent), value: formatPercent(values.availabilityRatio) },
  { label: withUnit('Skeleton coverage', FieldUnit.percent), value: formatPercent(values.skeletonRatio) },
  {
    label: withUnit('Working hours / day', FieldUnit.hours),
    value:
      draftWorkingHoursPerDay.value != null
        ? formatNumber(draftWorkingHoursPerDay.value, 2)
        : '—',
  },
  {
    label: withUnit('Working days / year', FieldUnit.days),
    value: formatNumber(workingDaysPerYear.value, 2),
    hint: AD_METRIC_HINTS.workingDays,
  },
])

const capacityRows = computed(() => {
  const rows: Array<{ label: string; value: string; hint?: string }> = [
    { label: withUnit('Paid leave / year', FieldUnit.days), value: formatNumber(values.paidLeaveDays, 2) },
    { label: withUnit('Other leave / year', FieldUnit.days), value: formatNumber(values.otherLeaveDays, 2) },
    { label: withUnit('Max daily overtime', FieldUnit.minutes), value: formatNumber(values.maxOvertimeMinutes, 2) },
    { label: withUnit('Weekend shift', FieldUnit.fte), value: formatNumber(values.weekendShiftHc, 2) },
    { label: withUnit('Automation ratio', FieldUnit.percent), value: formatPercent(values.automationRatio) },
    { label: withUnit('Max capacity days', FieldUnit.days), value: formatNumber(draftMaxCapacityDays.value, 2) },
    {
      label: withUnit('Production support', FieldUnit.fte),
      value: props.supportFte != null ? formatNumber(props.supportFte, 2) : '—',
      hint: AD_METRIC_HINTS.productionSupportFte,
    },
  ]
  if (showExerciseContext.value) {
    rows.push({
      label: withUnit('Daily capacity / agent', FieldUnit.transactions),
      value: formatNumber(draftDailyCapacityPerAgent.value, 0),
      hint: AD_METRIC_HINTS.dailyCapacityPerAgent,
    })
  }
  return rows
})

async function toRequest(): Promise<TeamSetupRequest | null> {
  const result = await validate()
  if (!result.valid) {
    const message = formErrorText(result.errors)
    if (message) toast.warning(message)
    return null
  }
  return toTeamSetupRequest(values)
}

defineExpose({ toRequest })
</script>

<template>
  <div class="flex flex-col gap-4">
    <Alert v-if="showExerciseContext" variant="info">
      <Info />
      <AlertDescription>
        These inputs are the capacity baseline shared by all scenarios. Cycle time comes from TMS.
        Production Support FTE comes from the workload registry.
      </AlertDescription>
    </Alert>

    <div
      class="grid gap-3 sm:grid-cols-2"
      :class="showExerciseContext ? 'lg:grid-cols-4' : undefined"
    >
      <AdMetric
        v-if="showExerciseContext"
        :label="withUnit('Cycle time', FieldUnit.seconds)"
        :value="cycleTimeSeconds != null ? formatNumber(cycleTimeSeconds, 2) : '—'"
        hint="TMS-fed, override available"
      />
      <AdMetric
        :label="withUnit('Production support', FieldUnit.fte)"
        :value="supportFte != null ? formatNumber(supportFte, 2) : '—'"
        :hint="AD_METRIC_HINTS.productionSupportFte"
      />
      <AdMetric
        v-if="showExerciseContext"
        :label="withUnit('Daily capacity / agent', FieldUnit.transactions)"
        :value="formatNumber(draftDailyCapacityPerAgent, 0)"
        :hint="AD_METRIC_HINTS.dailyCapacityPerAgent"
      />
      <AdMetric
        :label="withUnit('Working days', FieldUnit.days)"
        :value="formatNumber(workingDaysPerYear, 2)"
        :hint="AD_METRIC_HINTS.workingDays"
      />
    </div>

    <div v-if="readOnly" class="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <section class="rounded-lg border bg-card p-4">
        <h3 class="mb-3 text-sm font-bold">Basic Info And Headcount</h3>
        <DetailTable :rows="headcountRows" />
      </section>
      <section class="rounded-lg border bg-card p-4">
        <h3 class="mb-3 text-sm font-bold">SLA And Working Hours</h3>
        <DetailTable :rows="slaRows" />
      </section>
      <section class="rounded-lg border bg-card p-4 lg:col-span-2">
        <h3 class="mb-3 text-sm font-bold">Capacity Inputs</h3>
        <DetailTable :rows="capacityRows" />
      </section>
    </div>

    <div v-else class="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <section class="rounded-lg border bg-card p-4">
        <h3 class="mb-3 text-sm font-bold">Basic Info And Headcount</h3>
        <FieldGroup class="grid items-start gap-3 sm:grid-cols-2">
          <Field :data-invalid="Boolean(errors.agentsLt6m) || undefined">
            <FieldLabel for="team-setup-agents-lt6m">{{ withUnit('Agents <6 months', FieldUnit.hc) }}</FieldLabel>
            <NumberFieldControl
              id="team-setup-agents-lt6m"
              v-model="agentsLt6m"
              :min="0"
              :decimals="2"
              :invalid="Boolean(errors.agentsLt6m)"
            />
            <FieldError :errors="fieldErrors(errors.agentsLt6m)" />
          </Field>
          <Field :data-invalid="Boolean(errors.agents6To24m) || undefined">
            <FieldLabel for="team-setup-agents-6to24m">{{ withUnit('Agents 6–24 months', FieldUnit.hc) }}</FieldLabel>
            <NumberFieldControl
              id="team-setup-agents-6to24m"
              v-model="agents6To24m"
              :min="0"
              :decimals="2"
              :invalid="Boolean(errors.agents6To24m)"
            />
            <FieldError :errors="fieldErrors(errors.agents6To24m)" />
          </Field>
          <Field :data-invalid="Boolean(errors.agents24To48m) || undefined">
            <FieldLabel for="team-setup-agents-24to48m">{{ withUnit('Agents 24–48 months', FieldUnit.hc) }}</FieldLabel>
            <NumberFieldControl
              id="team-setup-agents-24to48m"
              v-model="agents24To48m"
              :min="0"
              :decimals="2"
              :invalid="Boolean(errors.agents24To48m)"
            />
            <FieldError :errors="fieldErrors(errors.agents24To48m)" />
          </Field>
          <Field :data-invalid="Boolean(errors.agentsGt48m) || undefined">
            <FieldLabel for="team-setup-agents-gt48m">{{ withUnit('Agents >48 months', FieldUnit.hc) }}</FieldLabel>
            <NumberFieldControl
              id="team-setup-agents-gt48m"
              v-model="agentsGt48m"
              :min="0"
              :decimals="2"
              :invalid="Boolean(errors.agentsGt48m)"
            />
            <FieldError :errors="fieldErrors(errors.agentsGt48m)" />
          </Field>
        </FieldGroup>
        <div class="mt-3 overflow-hidden rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Calculated</TableHead>
                <TableHead>Value</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell>{{ withUnit('Total agents', FieldUnit.hc) }}</TableCell>
                <TableCell>{{ formatNumber(draftTotalAgents, 2) }}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell>{{ withUnit('Average tenure', FieldUnit.years) }}</TableCell>
                <TableCell>
                  {{
                    draftAverageTenureYears != null
                      ? formatNumber(draftAverageTenureYears, 1)
                      : '—'
                  }}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </section>

      <section class="rounded-lg border bg-card p-4">
        <h3 class="mb-3 text-sm font-bold">SLA And Working Hours</h3>
        <FieldGroup class="grid items-start gap-3 sm:grid-cols-2">
          <Field :data-invalid="Boolean(errors.slaTurnaroundHours) || undefined">
            <FieldLabel for="team-setup-sla-turntime">{{ withUnit('SLA turntime', FieldUnit.hours) }}</FieldLabel>
            <NumberFieldControl
              id="team-setup-sla-turntime"
              v-model="slaTurnaroundHours"
              :min="0"
              :decimals="2"
              :invalid="Boolean(errors.slaTurnaroundHours)"
            />
            <FieldError :errors="fieldErrors(errors.slaTurnaroundHours)" />
          </Field>
          <Field :data-invalid="Boolean(errors.slaTargetRatio) || undefined">
            <FieldLabel for="team-setup-sla-target">{{ withUnit('SLA target', FieldUnit.percent) }}</FieldLabel>
            <NumberFieldControl
              id="team-setup-sla-target"
              v-model="slaTargetPercent"
              :min="0"
              :max="100"
              :invalid="Boolean(errors.slaTargetRatio)"
            />
            <FieldError :errors="fieldErrors(errors.slaTargetRatio)" />
          </Field>
          <Field :data-invalid="Boolean(errors.slaType) || undefined">
            <FieldLabel for="team-setup-sla-type">SLA type</FieldLabel>
            <NativeSelect
              id="team-setup-sla-type"
              v-model="slaType"
              class="w-full"
              :aria-invalid="Boolean(errors.slaType) || undefined"
            >
              <option value="">Select…</option>
              <option value="BUSINESS_HOURS">Working Hours</option>
              <option value="CALENDAR_HOURS">Calendar Hours</option>
            </NativeSelect>
            <FieldError :errors="fieldErrors(errors.slaType)" />
          </Field>
          <Field :data-invalid="Boolean(errors.weekendCode) || undefined">
            <FieldLabel for="team-setup-weekend-code">Weekend code</FieldLabel>
            <NativeSelect
              id="team-setup-weekend-code"
              v-model="weekendCode"
              class="w-full"
              :aria-invalid="Boolean(errors.weekendCode) || undefined"
            >
              <option
                v-for="option in WEEKEND_CODE_OPTIONS"
                :key="option.value"
                :value="option.value"
              >
                {{ option.label }}
              </option>
            </NativeSelect>
            <FieldError :errors="fieldErrors(errors.weekendCode)" />
          </Field>
          <Field :data-invalid="Boolean(errors.slaStartTime) || undefined">
            <FieldLabel>SLA clock start</FieldLabel>
            <TimePicker
              v-model="slaStartTime"
              aria-label="SLA clock start"
              class="w-full"
              :invalid="Boolean(errors.slaStartTime)"
            />
            <FieldError :errors="fieldErrors(errors.slaStartTime)" />
          </Field>
          <Field :data-invalid="Boolean(errors.slaEndTime) || undefined">
            <FieldLabel>SLA clock end</FieldLabel>
            <TimePicker
              v-model="slaEndTime"
              aria-label="SLA clock end"
              class="w-full"
              :invalid="Boolean(errors.slaEndTime)"
            />
            <FieldError :errors="fieldErrors(errors.slaEndTime)" />
          </Field>
          <Field :data-invalid="Boolean(errors.availabilityRatio) || undefined">
            <FieldLabel for="team-setup-availability">{{ withUnit('Availability ratio', FieldUnit.percent) }}</FieldLabel>
            <NumberFieldControl
              id="team-setup-availability"
              v-model="availabilityPercent"
              :min="0"
              :max="100"
              :invalid="Boolean(errors.availabilityRatio)"
            />
            <FieldError :errors="fieldErrors(errors.availabilityRatio)" />
          </Field>
          <Field :data-invalid="Boolean(errors.skeletonRatio) || undefined">
            <FieldLabel for="team-setup-skeleton">{{ withUnit('Skeleton coverage', FieldUnit.percent) }}</FieldLabel>
            <NumberFieldControl
              id="team-setup-skeleton"
              v-model="skeletonPercent"
              :min="0"
              :max="100"
              :invalid="Boolean(errors.skeletonRatio)"
            />
            <FieldError :errors="fieldErrors(errors.skeletonRatio)" />
          </Field>
        </FieldGroup>
        <div class="mt-3 overflow-hidden rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Calculated</TableHead>
                <TableHead>Value</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell>{{ withUnit('Working hours / day', FieldUnit.hours) }}</TableCell>
                <TableCell>
                  {{
                    draftWorkingHoursPerDay != null
                      ? formatNumber(draftWorkingHoursPerDay, 2)
                      : '—'
                  }}
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell>
                  <span class="inline-flex items-center gap-1.5">
                    <span>{{ withUnit('Working days / year', FieldUnit.days) }}</span>
                    <InfoHint
                      :title="withUnit('Working days / year', FieldUnit.days)"
                      :description="AD_METRIC_HINTS.workingDays"
                    />
                  </span>
                </TableCell>
                <TableCell>{{ formatNumber(workingDaysPerYear, 2) }}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </section>

      <section class="rounded-lg border bg-card p-4 lg:col-span-2">
        <h3 class="mb-3 text-sm font-bold">Capacity Inputs</h3>
        <FieldGroup class="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field :data-invalid="Boolean(errors.paidLeaveDays) || undefined">
            <FieldLabel for="team-setup-paid-leave">{{ withUnit('Paid leave / year', FieldUnit.days) }}</FieldLabel>
            <NumberFieldControl
              id="team-setup-paid-leave"
              v-model="paidLeaveDays"
              :min="0"
              :invalid="Boolean(errors.paidLeaveDays)"
            />
            <FieldError :errors="fieldErrors(errors.paidLeaveDays)" />
          </Field>
          <Field :data-invalid="Boolean(errors.otherLeaveDays) || undefined">
            <FieldLabel for="team-setup-other-leave">{{ withUnit('Other leave / year', FieldUnit.days) }}</FieldLabel>
            <NumberFieldControl
              id="team-setup-other-leave"
              v-model="otherLeaveDays"
              :min="0"
              :invalid="Boolean(errors.otherLeaveDays)"
            />
            <FieldError :errors="fieldErrors(errors.otherLeaveDays)" />
          </Field>
          <Field :data-invalid="Boolean(errors.maxOvertimeMinutes) || undefined">
            <FieldLabel for="team-setup-max-ot">{{ withUnit('Max daily overtime', FieldUnit.minutes) }}</FieldLabel>
            <NumberFieldControl
              id="team-setup-max-ot"
              v-model="maxOvertimeMinutes"
              :min="0"
              :invalid="Boolean(errors.maxOvertimeMinutes)"
            />
            <FieldError :errors="fieldErrors(errors.maxOvertimeMinutes)" />
          </Field>
          <Field :data-invalid="Boolean(errors.weekendShiftHc) || undefined">
            <FieldLabel for="team-setup-weekend-shift">{{ withUnit('Weekend shift', FieldUnit.fte) }}</FieldLabel>
            <NumberFieldControl
              id="team-setup-weekend-shift"
              v-model="weekendShiftHc"
              :min="0"
              :invalid="Boolean(errors.weekendShiftHc)"
            />
            <FieldError :errors="fieldErrors(errors.weekendShiftHc)" />
          </Field>
          <Field :data-invalid="Boolean(errors.automationRatio) || undefined">
            <FieldLabel for="team-setup-automation">{{ withUnit('Automation ratio', FieldUnit.percent) }}</FieldLabel>
            <NumberFieldControl
              id="team-setup-automation"
              v-model="automationPercent"
              :min="0"
              :max="100"
              :invalid="Boolean(errors.automationRatio)"
            />
            <FieldError :errors="fieldErrors(errors.automationRatio)" />
          </Field>
        </FieldGroup>
        <div class="mt-3 overflow-hidden rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Calculated</TableHead>
                <TableHead>Value</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell>{{ withUnit('Max capacity days', FieldUnit.days) }}</TableCell>
                <TableCell>{{ formatNumber(draftMaxCapacityDays, 2) }}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell>
                  <span class="inline-flex items-center gap-1.5">
                    <span>{{ withUnit('Production support', FieldUnit.fte) }}</span>
                    <InfoHint
                      :title="withUnit('Production support', FieldUnit.fte)"
                      :description="AD_METRIC_HINTS.productionSupportFte"
                    />
                  </span>
                </TableCell>
                <TableCell>
                  {{ supportFte != null ? formatNumber(supportFte, 2) : '—' }}
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell>
                  <span class="inline-flex items-center gap-1.5">
                    <span>{{ withUnit('Daily capacity / agent', FieldUnit.transactions) }}</span>
                    <InfoHint
                      :title="withUnit('Daily capacity / agent', FieldUnit.transactions)"
                      :description="AD_METRIC_HINTS.dailyCapacityPerAgent"
                    />
                  </span>
                </TableCell>
                <TableCell>
                  {{ formatNumber(draftDailyCapacityPerAgent, 0) }}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  </div>
</template>
