<script setup lang="ts">
import { ref } from 'vue'

import StatusBadge from '@/components/StatusBadge.vue'
import TableTextLink from '@/components/TableTextLink.vue'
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

import { formatTmsRatioPercent, TMS_RATIO_REASONS, TMS_RATIO_SOURCES } from '../tmsRatio'
import type { MonthMismatch, ValidationFinding, ValidationRuleCode } from '../types'
import { formatNumber } from './associated-data/adTypes'

defineProps<{
  findings: ValidationFinding[]
  emptyText?: string
}>()

const findingLabel: Record<ValidationRuleCode, string> = {
  DAILY_VS_MONTHLY: 'Daily total vs monthly total',
  TMS_RATIO: 'TMS ratio vs period volume',
  DAILY_SIZING_OMITTED: 'Daily forecast not saved',
}

const reasonLabel: Record<string, string> = {
  'both-empty': 'No monthly or daily actuals to compare',
  'monthly-empty': 'No monthly actuals to compare',
  'daily-empty': 'No daily actuals to compare',
  'no-overlap': 'No overlapping months to compare',
  matched: 'Overlapping months match',
  mismatch: 'Overlapping months do not match',
  ok: 'TMS ratio is at least 80%',
  'incomplete-coverage': 'Daily volume is missing for some dates in the TMS period',
  'below-threshold': 'TMS ratio is below 80%',
  'daily-volume-zero': 'Daily volume in the TMS period sums to 0',
  'monthly-volume-missing':
    'Daily does not cover the TMS period, and monthly volume is missing',
  'monthly-volume-zero':
    'Daily does not cover the TMS period, and the monthly total is 0',
  'no-daily-volume':
    'No Daily Volume was entered. Daily sizing was not run. Monthly sizing was saved.',
  'daily-forecast-omitted':
    'Daily forecast was not saved. Monthly sizing was saved.',
}

const mismatchOpen = ref(false)
const mismatchRows = ref<MonthMismatch[]>([])
const missingDatesOpen = ref(false)
const missingDateRows = ref<string[]>([])

function findingDetail(finding: ValidationFinding): string {
  const reason = finding.detail?.reason
  const compared = finding.detail?.comparedMonths ?? 0
  const mismatchCount = finding.detail?.mismatches?.length ?? 0

  if (finding.ruleCode === 'DAILY_VS_MONTHLY') {
    if (reason === 'mismatch') {
      if (compared > 0 && mismatchCount > 0 && mismatchCount < compared) {
        return `${mismatchCount} of ${compared} overlapping months do not match`
      }
      if (mismatchCount > 0) {
        return `${mismatchCount} overlapping month${mismatchCount === 1 ? '' : 's'} do not match`
      }
      return reasonLabel.mismatch ?? 'Overlapping months do not match'
    }
    if (reason === 'matched' && compared > 0) {
      return `${compared} overlapping month${compared === 1 ? '' : 's'} match`
    }
  }

  const label = reason && reasonLabel[reason] ? reasonLabel[reason] : (reason ?? '—')
  if (finding.ruleCode !== 'TMS_RATIO' || !finding.detail) return label
  const extras: string[] = []
  if (
    finding.detail.reason === TMS_RATIO_REASONS.incompleteCoverage
    || finding.detail.reason === TMS_RATIO_REASONS.monthlyVolumeMissing
  ) {
    const missing = finding.detail.missingDateCount
    if (missing != null) extras.push(`${missing} day${missing === 1 ? '' : 's'} without Daily volume`)
  }
  if (finding.detail.denominatorSource === TMS_RATIO_SOURCES.monthlyAverage) {
    const months = finding.detail.monthlyMonthCount ?? 0
    extras.push(`monthly average, ${months} month${months === 1 ? '' : 's'}`)
  }
  if (finding.detail.ratio != null) extras.push(formatTmsRatioPercent(finding.detail.ratio))
  return extras.length ? `${label} (${extras.join(', ')})` : label
}

function mismatchesOf(finding: ValidationFinding) {
  return finding.detail?.mismatches ?? []
}

function missingDatesOf(finding: ValidationFinding) {
  if (finding.ruleCode !== 'TMS_RATIO') return []
  const reason = finding.detail?.reason
  if (
    reason !== TMS_RATIO_REASONS.incompleteCoverage
    && reason !== TMS_RATIO_REASONS.monthlyVolumeMissing
  ) {
    return []
  }
  return finding.detail.missingDates ?? []
}

function mismatchLinkLabel(finding: ValidationFinding) {
  const count = mismatchesOf(finding).length
  return `View ${count} month${count === 1 ? '' : 's'}`
}

function missingDatesLinkLabel(finding: ValidationFinding) {
  const count = missingDatesOf(finding).length
  return `View ${count} day${count === 1 ? '' : 's'}`
}

function openMismatches(finding: ValidationFinding) {
  mismatchRows.value = mismatchesOf(finding)
  mismatchOpen.value = true
}

function openMissingDates(finding: ValidationFinding) {
  missingDateRows.value = missingDatesOf(finding)
  missingDatesOpen.value = true
}

function formatVolume(value: string) {
  const n = Number(value)
  return Number.isFinite(n) ? formatNumber(n, 2) : value || '—'
}
</script>

<template>
  <div>
    <div class="min-w-0 overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Check</TableHead>
            <TableHead class="w-28">Severity</TableHead>
            <TableHead>Detail</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow v-for="finding in findings" :key="finding.ruleCode">
            <TableCell class="whitespace-normal align-top">
              {{ findingLabel[finding.ruleCode] ?? finding.ruleCode }}
            </TableCell>
            <TableCell class="align-top">
              <StatusBadge :status="finding.severity" />
            </TableCell>
            <TableCell class="whitespace-normal align-top">
              <div class="min-w-0 break-words">{{ findingDetail(finding) }}</div>
              <TableTextLink
                v-if="mismatchesOf(finding).length"
                class="mt-1"
                @click="openMismatches(finding)"
              >
                {{ mismatchLinkLabel(finding) }}
              </TableTextLink>
              <TableTextLink
                v-if="missingDatesOf(finding).length"
                class="mt-1"
                @click="openMissingDates(finding)"
              >
                {{ missingDatesLinkLabel(finding) }}
              </TableTextLink>
            </TableCell>
          </TableRow>
          <TableRow v-if="!findings.length">
            <TableCell colspan="3" class="text-muted-foreground">
              {{ emptyText || 'No validation findings returned.' }}
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>

    <Dialog v-model:open="mismatchOpen">
      <DialogContent class="flex max-h-[85vh] w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
        <DialogHeader class="mx-0 mt-0 shrink-0 rounded-none px-6 py-4">
          <DialogTitle>Daily vs monthly mismatch</DialogTitle>
          <DialogDescription>
            Overlapping months where the Daily total does not match the Monthly actual.
          </DialogDescription>
        </DialogHeader>

        <div class="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <div class="min-w-0 overflow-x-auto rounded-lg border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Month</TableHead>
                  <TableHead class="text-right">Daily</TableHead>
                  <TableHead class="text-right">Monthly</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow v-for="mismatch in mismatchRows" :key="mismatch.month">
                  <TableCell>{{ mismatch.month }}</TableCell>
                  <TableCell class="text-right tabular-nums">
                    {{ formatVolume(mismatch.daily) }}
                  </TableCell>
                  <TableCell class="text-right tabular-nums">
                    {{ formatVolume(mismatch.monthly) }}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </div>

        <DialogFooter class="mx-0 mt-0 mb-0 shrink-0 rounded-none px-5 py-3">
          <Button type="button" variant="outline" @click="mismatchOpen = false">Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog v-model:open="missingDatesOpen">
      <DialogContent class="flex max-h-[85vh] w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
        <DialogHeader class="mx-0 mt-0 shrink-0 rounded-none px-6 py-4">
          <DialogTitle>Missing Daily volume dates</DialogTitle>
          <DialogDescription>
            Dates in the TMS period without Daily volume.
          </DialogDescription>
        </DialogHeader>

        <div class="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <div class="min-w-0 overflow-x-auto rounded-lg border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow v-for="date in missingDateRows" :key="date">
                  <TableCell>{{ date }}</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </div>

        <DialogFooter class="mx-0 mt-0 mb-0 shrink-0 rounded-none px-5 py-3">
          <Button type="button" variant="outline" @click="missingDatesOpen = false">Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>
</template>
