<script setup lang="ts">
import { computed } from 'vue'

import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { NativeSelect } from '@/components/ui/native-select'
import { NumberFieldControl } from '@/components/ui/number-field'
import { Spinner } from '@/components/ui/spinner'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { TimePicker } from '@/components/ui/time-picker'
import { formatClock } from '@/components/ui/time-picker/clock'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { RIGHT_SIZING_HC_HINT, SHIFT_INPUT_HINT_LINES, SHIFT_INPUTS_HINT } from '../scenarioHints'
import { MAX_SCENARIO_SHIFTS, type ShiftDraft } from '../schemas/scenario'
import type { DailySizingView, MonthlySizingView, SlotSimulationView, TeamSetup } from '../types'
import { WEEKEND_CODE_OPTIONS, weekendCodeLabel } from '../weekendCodes'
import PeriodDerivedHints from './PeriodDerivedHints.vue'
import SimulationLogicDialog from './SimulationLogicDialog.vue'
import SizingSimulationCharts from './SizingSimulationCharts.vue'
import SlotSimulationCharts from './SlotSimulationCharts.vue'

export type { ShiftDraft }

const props = defineProps<{
  exerciseId: string
  sizingMonth?: string
  readOnly: boolean
  busy: boolean
  runningSizing: boolean
  runningSlot: boolean
  rightSizingHc: number
  shiftRows: ShiftDraft[]
  sizingCompleted: boolean
  slotCompleted: boolean
  slotLocked: boolean
  slotLockReason?: string | null
  latestMonthlySizing: MonthlySizingView | null
  latestDailySizing: DailySizingView | null
  latestSlotSimulation: SlotSimulationView | null
  forecastNotice?: string | null
  teamSetup: TeamSetup | null
  shiftSetupLabel: string
  rightSizingHcError?: string
  shiftsError?: string
  shiftFieldErrors?: Array<{
    startTime?: string
    durationHours?: string
    headcount?: string
    weekendCode?: string
  }>
}>()

const emit = defineEmits<{
  'update:rightSizingHc': [value: number]
  'update:shift': [payload: { index: number; patch: Partial<ShiftDraft> }]
  runSizing: []
  runSlot: []
  addShift: []
  removeShift: []
}>()

function updateShift(index: number, patch: Partial<ShiftDraft>) {
  emit('update:shift', { index, patch })
}

const showShiftInputs = computed(() => props.readOnly || !props.slotLocked)
const atShiftLimit = computed(() => props.shiftRows.length >= MAX_SCENARIO_SHIFTS)

function formatShiftTime(value?: string | null) {
  return formatClock(value)
}
</script>

<template>
  <div class="grid min-w-0 gap-3.5">
    <!-- Sizing Simulation Panel -->
    <section class="rounded-lg border bg-card p-4">
      <div class="mb-3 flex items-center justify-between gap-2">
        <h3 class="text-base font-bold">1. Sizing Simulation</h3>
        <SimulationLogicDialog kind="sizing" />
      </div>
      <div class="mb-3.5 rounded-lg border bg-card p-4">
        <div class="mb-3 flex items-center justify-between gap-2">
          <h4 class="text-sm font-bold">Sizing Inputs</h4>
          <Button
            v-if="!readOnly"
            :disabled="busy"
            :loading="runningSizing"
            @click="emit('runSizing')"
          >
            {{ runningSizing ? 'Running…' : 'Run Simulation' }}
          </Button>
        </div>
        <div class="grid max-w-xs gap-1 text-sm">
          <div class="inline-flex items-center gap-1.5">
            <span>Right Sizing HC</span>
            <PeriodDerivedHints
              title="Right Sizing HC"
              :description="RIGHT_SIZING_HC_HINT"
            />
          </div>
          <p v-if="readOnly" class="font-medium">
            {{ rightSizingHc > 0 ? rightSizingHc.toFixed(2) : '—' }}
          </p>
          <template v-else>
            <NumberFieldControl
              :model-value="rightSizingHc"
              :min="0"
              :disabled="busy"
              :invalid="Boolean(rightSizingHcError)"
              @update:model-value="emit('update:rightSizingHc', Number($event ?? 0))"
            />
            <p v-if="rightSizingHcError" class="text-xs text-destructive">
              {{ rightSizingHcError }}
            </p>
          </template>
        </div>
      </div>

      <Alert v-if="sizingCompleted && forecastNotice" variant="warning" class="mb-3.5">
        <AlertDescription>{{ forecastNotice }}</AlertDescription>
      </Alert>
      <SizingSimulationCharts
        v-if="sizingCompleted"
        :exercise-id="exerciseId"
        :sizing-month="sizingMonth"
        :monthly="latestMonthlySizing"
        :daily="latestDailySizing"
        :team-setup="teamSetup"
      />
      <div
        v-else-if="runningSizing"
        class="flex flex-col items-center justify-center gap-2 rounded-md border border-dashed px-3 py-10 text-sm text-muted-foreground"
      >
        <Spinner class="size-6" />
        <span>Running sizing…</span>
      </div>
      <div
        v-else
        class="rounded-md border border-dashed px-3 py-10 text-center text-sm text-muted-foreground"
      >
        {{
          readOnly
            ? 'No saved sizing simulation for this scenario.'
            : 'Run Sizing Simulation to generate forecast and simulation results.'
        }}
      </div>
    </section>

    <!-- Slot Simulation Panel -->
    <section class="min-w-0 overflow-hidden rounded-lg border bg-card p-4">
      <div class="mb-3 flex items-center justify-between gap-2">
        <h3 class="text-base font-bold">2. Slot Simulation</h3>
        <SimulationLogicDialog kind="slot" />
      </div>

      <div v-if="showShiftInputs" class="mb-3.5 min-w-0 overflow-hidden rounded-lg border bg-card p-4">
        <div class="mb-3 flex items-center justify-between gap-2">
          <h4 class="inline-flex items-center gap-1.5 text-sm font-bold">
            Shift Inputs
            <PeriodDerivedHints
              title="Shift Inputs"
              :description="SHIFT_INPUTS_HINT"
              :lines="SHIFT_INPUT_HINT_LINES"
            />
          </h4>
          <Button
            v-if="!readOnly"
            :disabled="busy"
            :loading="runningSlot"
            @click="emit('runSlot')"
          >
            {{ runningSlot ? 'Running…' : 'Run Simulation' }}
          </Button>
        </div>

        <p v-if="shiftsError" class="mb-2 text-xs text-destructive">{{ shiftsError }}</p>
        <div v-if="!readOnly" class="mb-2.5 flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            :disabled="busy || atShiftLimit"
            @click="emit('addShift')"
          >
            Add
          </Button>
          <Button
            variant="destructive"
            size="sm"
            :disabled="busy || shiftRows.length <= 1"
            @click="emit('removeShift')"
          >
            Remove
          </Button>
          <span v-if="atShiftLimit" class="text-xs text-muted-foreground">
            Maximum {{ MAX_SCENARIO_SHIFTS }} shifts.
          </span>
        </div>

        <div class="w-full min-w-0 overflow-x-auto rounded-md border">
          <Table class="w-max min-w-full">
            <TableHeader>
              <TableRow>
                <TableHead class="sticky left-0 z-10 min-w-36 bg-card"></TableHead>
                <TableHead
                  v-for="row in shiftRows"
                  :key="row.shiftNo"
                  class="min-w-[14rem]"
                >
                  Shift {{ row.shiftNo }}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell class="sticky left-0 z-10 bg-card text-muted-foreground">
                  Start
                </TableCell>
                <TableCell
                  v-for="(row, index) in shiftRows"
                  :key="`start-${row.shiftNo}`"
                  class="min-w-[14rem]"
                >
                  <span v-if="readOnly">{{ formatShiftTime(row.startTime) }}</span>
                  <div v-else class="grid gap-1">
                    <TimePicker
                      :model-value="row.startTime"
                      class="w-[140px]"
                      :disabled="busy"
                      :invalid="Boolean(shiftFieldErrors?.[index]?.startTime)"
                      :aria-label="`Shift ${row.shiftNo} start`"
                      @update:model-value="updateShift(index, { startTime: $event })"
                    />
                    <p
                      v-if="shiftFieldErrors?.[index]?.startTime"
                      class="text-xs text-destructive"
                    >
                      {{ shiftFieldErrors[index]?.startTime }}
                    </p>
                  </div>
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell class="sticky left-0 z-10 bg-card text-muted-foreground">
                  Duration (hours)
                </TableCell>
                <TableCell
                  v-for="(row, index) in shiftRows"
                  :key="`dur-${row.shiftNo}`"
                  class="min-w-[14rem]"
                >
                  <span v-if="readOnly">{{ row.durationHours ?? '—' }}</span>
                  <div v-else class="grid gap-1">
                    <NumberFieldControl
                      :model-value="row.durationHours"
                      :min="0.25"
                      :step="0.25"
                      :decimals="2"
                      :disabled="busy"
                      :invalid="Boolean(shiftFieldErrors?.[index]?.durationHours)"
                      @update:model-value="updateShift(index, { durationHours: $event })"
                    />
                    <p
                      v-if="shiftFieldErrors?.[index]?.durationHours"
                      class="text-xs text-destructive"
                    >
                      {{ shiftFieldErrors[index]?.durationHours }}
                    </p>
                  </div>
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell class="sticky left-0 z-10 bg-card text-muted-foreground">
                  Capacity FTE
                </TableCell>
                <TableCell
                  v-for="(row, index) in shiftRows"
                  :key="`hc-${row.shiftNo}`"
                  class="min-w-[14rem]"
                >
                  <span v-if="readOnly">{{ row.headcount ?? '—' }}</span>
                  <div v-else class="grid gap-1">
                    <NumberFieldControl
                      :model-value="row.headcount"
                      :min="0"
                      :disabled="busy"
                      :invalid="Boolean(shiftFieldErrors?.[index]?.headcount)"
                      @update:model-value="updateShift(index, { headcount: $event })"
                    />
                    <p
                      v-if="shiftFieldErrors?.[index]?.headcount"
                      class="text-xs text-destructive"
                    >
                      {{ shiftFieldErrors[index]?.headcount }}
                    </p>
                  </div>
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell class="sticky left-0 z-10 bg-card text-muted-foreground">
                  Team Weekend
                </TableCell>
                <TableCell
                  v-for="(row, index) in shiftRows"
                  :key="`wk-${row.shiftNo}`"
                  class="min-w-[14rem]"
                >
                  <span v-if="readOnly">{{ weekendCodeLabel(row.weekendCode) }}</span>
                  <div v-else class="grid gap-1">
                    <Label class="sr-only" :for="`shift-weekend-${row.shiftNo}`">
                      Shift {{ row.shiftNo }} Team Weekend
                    </Label>
                    <NativeSelect
                      :id="`shift-weekend-${row.shiftNo}`"
                      :model-value="row.weekendCode"
                      class="w-full"
                      :disabled="busy"
                      :aria-invalid="Boolean(shiftFieldErrors?.[index]?.weekendCode)"
                      @update:model-value="updateShift(index, { weekendCode: String($event ?? '') })"
                    >
                      <option
                        v-for="option in WEEKEND_CODE_OPTIONS"
                        :key="option.value"
                        :value="option.value"
                      >
                        {{ option.label }}
                      </option>
                    </NativeSelect>
                    <p
                      v-if="shiftFieldErrors?.[index]?.weekendCode"
                      class="text-xs text-destructive"
                    >
                      {{ shiftFieldErrors[index]?.weekendCode }}
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </div>
      <div
        v-else
        class="mb-3.5 rounded-md border border-dashed px-3 py-10 text-center text-sm text-muted-foreground"
      >
        {{ slotLockReason || 'Slot Simulation is locked.' }}
      </div>

      <section
        v-if="showShiftInputs && slotCompleted && latestSlotSimulation"
        class="rounded-lg border bg-card p-4"
      >
        <h4 class="mb-3 text-sm font-bold">Slot Simulation Result</h4>
        <div class="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div class="rounded-md border px-3 py-2.5">
            <div class="text-xs text-muted-foreground">TAT on period (%)</div>
            <div
              class="mt-1 font-semibold"
              :class="
                latestSlotSimulation.slaTargetRatio != null &&
                Number(latestSlotSimulation.tatOnPeriod) <
                  Number(latestSlotSimulation.slaTargetRatio)
                  ? 'text-destructive'
                  : undefined
              "
            >
              {{ (Number(latestSlotSimulation.tatOnPeriod) * 100).toFixed(2) }}
            </div>
            <div class="mt-0.5 text-xs text-muted-foreground">
              Target
              {{
                latestSlotSimulation.slaTargetRatio == null
                  ? '—'
                  : Math.round(Number(latestSlotSimulation.slaTargetRatio) * 100)
              }}
            </div>
          </div>
          <div class="rounded-md border px-3 py-2.5">
            <div class="text-xs text-muted-foreground">Actual vs theoretical (%)</div>
            <div class="mt-1 font-semibold">
              {{ (Number(latestSlotSimulation.actualVsTheoretical) * 100).toFixed(0) }}
            </div>
            <div class="mt-0.5 text-xs text-muted-foreground">
              sum(capacity) / sum(manual)
            </div>
          </div>
          <div class="rounded-md border px-3 py-2.5">
            <div class="text-xs text-muted-foreground">Shift setup</div>
            <div class="mt-1 font-semibold">{{ latestSlotSimulation.shiftCount }}</div>
            <div class="mt-0.5 text-xs text-muted-foreground">{{ shiftSetupLabel }}</div>
          </div>
        </div>
        <SlotSimulationCharts :simulation="latestSlotSimulation" />
      </section>
      <div
        v-else-if="showShiftInputs && runningSlot"
        class="flex flex-col items-center justify-center gap-2 rounded-md border border-dashed px-3 py-10 text-sm text-muted-foreground"
      >
        <Spinner class="size-6" />
        <span>Running slot simulation…</span>
      </div>
    </section>
  </div>
</template>
