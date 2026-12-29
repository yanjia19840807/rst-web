<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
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
import { AUDIT_ENTITY_TYPES, auditActionsFor } from '../types'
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
  return { from: shiftDate(today, -29), to: today }
}

function startOfDay(isoDate: string) {
  return new Date(`${isoDate}T00:00:00`).toISOString()
}

function exclusiveEnd(isoDate: string) {
  const end = new Date(`${isoDate}T00:00:00`)
  end.setDate(end.getDate() + 1)
  return end.toISOString()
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

const actionOptions = computed(() => auditActionsFor(draft.entityType))

watch(
  () => draft.entityType,
  (entityType) => {
    if (!draft.action) return
    const allowed = auditActionsFor(entityType).some((item) => item.value === draft.action)
    if (!allowed) draft.action = ''
  },
)

const request = computed(() => {
  return {
    from: applied.value.from ? startOfDay(applied.value.from) : '',
    to: applied.value.to ? exclusiveEnd(applied.value.to) : '',
    entityType: applied.value.entityType,
    action: applied.value.action,
    q: applied.value.q,
    page: page.value,
    pageSize: pageSize.value,
  }
})

const events = useAuditEventsQuery(request)
watch(
  () => events.isError.value,
  (isError) => {
    if (!isError) return
    toast.error(
      events.error.value instanceof Error
        ? events.error.value.message
        : 'Could not load audit events.',
    )
  },
)
const rows = computed(() => events.data.value?.items ?? [])
const total = computed(() => events.data.value?.total ?? 0)

function apply() {
  if (draft.from && draft.to && draft.from > draft.to) {
    toast.error('The end date is before the start date.')
    return
  }
  applied.value = {
    from: draft.from,
    to: draft.to,
    entityType: draft.entityType,
    action: draft.action,
    q: draft.q.trim(),
  }
  page.value = 1
}

function clear() {
  draft.from = ''
  draft.to = ''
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
            <option v-for="item in actionOptions" :key="item.value" :value="item.value">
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

      <DataTable
        resizable
        :column-layout-key="COLUMN_LAYOUT.auditEvents"
        :columns="auditColumns"
        :data="rows"
        :pending="events.isPending.value"
        empty-text="No audit events."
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
