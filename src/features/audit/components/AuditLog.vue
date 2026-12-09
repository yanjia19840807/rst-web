<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { toast } from 'vue-sonner'

import QueryPanel from '@/components/QueryPanel.vue'
import TablePager from '@/components/TablePager.vue'
import { Card, CardContent } from '@/components/ui/card'
import { COLUMN_LAYOUT } from '@/components/ui/data-table/columnSizingStorage'
import { DataTable } from '@/components/ui/data-table'
import { DatePicker } from '@/components/ui/date-picker'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import FilterField from '@/features/governance-reports/components/FilterField.vue'

import { useAuditEventsQuery } from '../queries'
import { AUDIT_ACTIONS, AUDIT_ENTITY_TYPES } from '../types'
import { auditColumns } from './auditColumns'

const fieldClass = 'w-[180px]'

function localDate(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function shiftDate(isoDate: string, days: number) {
  const [year = 1970, month = 1, day = 1] = isoDate.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  date.setDate(date.getDate() + days)
  return localDate(date)
}

function defaultRange() {
  const today = localDate(new Date())
  return { from: shiftDate(today, -6), to: today }
}

function resolveRange(from: string, to: string) {
  const fallback = defaultRange()
  const start = from || (to ? shiftDate(to, -6) : fallback.from)
  const end = to || fallback.to
  if (start > end) return null
  return { from: start, to: end }
}

function instantRange(from: string, to: string) {
  const start = new Date(`${from}T00:00:00`)
  const end = new Date(`${to}T00:00:00`)
  end.setDate(end.getDate() + 1)
  return { from: start.toISOString(), to: end.toISOString() }
}

const initial = defaultRange()
const draft = reactive({
  from: initial.from,
  to: initial.to,
  entityType: '',
  action: '',
  q: '',
})
const applied = ref({ ...draft })
const page = ref(1)
const pageSize = ref(10)

const request = computed(() => {
  const range = instantRange(applied.value.from, applied.value.to)
  return {
    ...range,
    entityType: applied.value.entityType,
    action: applied.value.action,
    q: applied.value.q,
    page: page.value,
    pageSize: pageSize.value,
  }
})

const events = useAuditEventsQuery(request)
const rows = computed(() => events.data.value?.items ?? [])
const total = computed(() => events.data.value?.total ?? 0)

function apply() {
  const range = resolveRange(draft.from, draft.to)
  if (!range) {
    toast.error('The end date is before the start date.')
    return
  }
  draft.from = range.from
  draft.to = range.to
  applied.value = {
    from: range.from,
    to: range.to,
    entityType: draft.entityType,
    action: draft.action,
    q: draft.q.trim(),
  }
  page.value = 1
}

function clear() {
  const range = defaultRange()
  draft.from = range.from
  draft.to = range.to
  draft.entityType = ''
  draft.action = ''
  draft.q = ''
  apply()
}
</script>

<template>
  <Card>
    <CardContent class="space-y-3">
      <QueryPanel @search="apply" @clear="clear">
        <FilterField label="From">
          <DatePicker v-model="draft.from" aria-label="From" placeholder="From" :class="fieldClass" />
        </FilterField>
        <FilterField label="To">
          <DatePicker v-model="draft.to" aria-label="To" placeholder="To" :class="fieldClass" />
        </FilterField>
        <FilterField label="Object type">
          <NativeSelect
            :class="fieldClass"
            :model-value="draft.entityType"
            placeholder="All"
            @update:model-value="draft.entityType = String($event ?? '')"
          >
            <option v-for="item in AUDIT_ENTITY_TYPES" :key="item.value" :value="item.value">
              {{ item.label }}
            </option>
          </NativeSelect>
        </FilterField>
        <FilterField label="Action">
          <NativeSelect
            :class="fieldClass"
            :model-value="draft.action"
            placeholder="All"
            @update:model-value="draft.action = String($event ?? '')"
          >
            <option v-for="item in AUDIT_ACTIONS" :key="item.value" :value="item.value">
              {{ item.label }}
            </option>
          </NativeSelect>
        </FilterField>
        <FilterField label="Person">
          <Input
            v-model="draft.q"
            class="w-[220px]"
            placeholder="Name or CCGID"
            aria-label="Person"
          />
        </FilterField>
      </QueryPanel>

      <p v-if="events.isError.value" class="text-sm text-destructive">Could not load audit events.</p>
      <DataTable
        resizable
        :column-layout-key="COLUMN_LAYOUT.auditEvents"
        :columns="auditColumns"
        :data="rows"
        :pending="events.isPending.value"
        empty-text="No audit events in this period."
      />
      <TablePager
        v-if="total > 0"
        :total="total"
        :page="page"
        :page-size="pageSize"
        label="events"
        @update:page="page = $event"
        @update:page-size="
          (size) => {
            pageSize = size
            page = 1
          }
        "
      />
    </CardContent>
  </Card>
</template>
