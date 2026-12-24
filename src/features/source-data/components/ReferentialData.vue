<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { createColumnHelper, type ColumnDef } from '@tanstack/vue-table'
import { useQueryClient } from '@tanstack/vue-query'
import { toast } from 'vue-sonner'

import ListLoading from '@/components/ListLoading.vue'
import TabStrip from '@/components/TabStrip.vue'
import TablePager from '@/components/TablePager.vue'
import { Card, CardContent } from '@/components/ui/card'
import { COLUMN_LAYOUT } from '@/components/ui/data-table/columnSizingStorage'
import { DataTable } from '@/components/ui/data-table'
import '@/components/ui/data-table/types'
import { Input } from '@/components/ui/input'
import { Field, FieldLabel } from '@/components/ui/field'
import { NativeSelect } from '@/components/ui/native-select'

import {
  sourceDataQueryKeys,
  useReferentialCountriesQuery,
  useReferentialMappingsQuery,
  useReferentialProcessesQuery,
} from '../queries'
import type {
  ReferentialCountry,
  ReferentialMapping,
  ReferentialProcess,
  ReferentialSnapshot,
} from '../types'

type ReferentialTab = 'process' | 'country' | 'mapping'
type StatusFilter = 'all' | 'active' | 'inactive'
type ApplicabilityFilter = 'all' | 'yes' | 'no'

const tabs = [
  { key: 'process' as const, label: 'GBS Process' },
  { key: 'country' as const, label: 'Customer Country' },
  { key: 'mapping' as const, label: 'Country Mapping' },
]

const props = withDefaults(defineProps<{ active?: boolean }>(), { active: true })
const queryClient = useQueryClient()
const tab = ref<ReferentialTab>('process')
const processFilters = reactive({
  q: '',
  applicability: 'all' as ApplicabilityFilter,
  status: 'all' as StatusFilter,
})
const countryFilters = reactive({ q: '', status: 'active' as StatusFilter })
const mappingFilters = reactive({ carrier: '', customerCountry: '', convertedCountry: '' })
const processPage = reactive({ page: 1, pageSize: 10 })
const countryPage = reactive({ page: 1, pageSize: 10 })
const mappingPage = reactive({ page: 1, pageSize: 10 })

const processQuery = useReferentialProcessesQuery(() => props.active && tab.value === 'process')
const countryQuery = useReferentialCountriesQuery(() => props.active && tab.value === 'country')
const mappingQuery = useReferentialMappingsQuery(() => props.active && tab.value === 'mapping')

watch(
  () => props.active,
  (isActive, wasActive) => {
    if (!isActive || wasActive !== false) return
    void queryClient.invalidateQueries({
      queryKey: sourceDataQueryKeys.referential,
      predicate: (query) => query.state.data !== undefined,
    })
  },
)

watch(
  () => [processFilters.q, processFilters.applicability, processFilters.status],
  () => {
    processPage.page = 1
  },
)
watch(
  () => [countryFilters.q, countryFilters.status],
  () => {
    countryPage.page = 1
  },
)
watch(
  () => [mappingFilters.carrier, mappingFilters.customerCountry, mappingFilters.convertedCountry],
  () => {
    mappingPage.page = 1
  },
)

function includes(value: string, query: string) {
  return value.toLowerCase().includes(query)
}

function statusMatches(status: string, filter: StatusFilter) {
  if (filter === 'all') return true
  return status.trim().toLowerCase() === filter
}

const processRows = computed(() => {
  const q = processFilters.q.trim().toLowerCase()
  return (processQuery.data.value?.items ?? []).filter((row) => {
    if (processFilters.applicability === 'yes' && !row.rstApplicable) return false
    if (processFilters.applicability === 'no' && row.rstApplicable) return false
    if (!statusMatches(row.status, processFilters.status)) return false
    if (!q) return true
    return [row.pl3Code, row.level3, row.domain, row.pl1, row.pl2].some((value) => includes(value, q))
  })
})

const countryRows = computed(() => {
  const q = countryFilters.q.trim().toLowerCase()
  return (countryQuery.data.value?.items ?? []).filter((row) => {
    if (!statusMatches(row.status, countryFilters.status)) return false
    if (!q) return true
    return includes(row.title, q)
  })
})

const mappingRows = computed(() => {
  const carrier = mappingFilters.carrier.trim().toLowerCase()
  const customerCountry = mappingFilters.customerCountry.trim().toLowerCase()
  const convertedCountry = mappingFilters.convertedCountry.trim().toLowerCase()
  return (mappingQuery.data.value?.items ?? []).filter((row) => {
    if (carrier && !includes(row.carrier, carrier)) return false
    if (customerCountry && !includes(row.customerCountry, customerCountry)) return false
    if (convertedCountry && !includes(row.convertedCountry, convertedCountry)) return false
    return true
  })
})

function pageOf<T>(rows: T[], page: { page: number; pageSize: number }) {
  const start = (page.page - 1) * page.pageSize
  return rows.slice(start, start + page.pageSize)
}

const processPageRows = computed(() => pageOf(processRows.value, processPage))
const countryPageRows = computed(() => pageOf(countryRows.value, countryPage))
const mappingPageRows = computed(() => pageOf(mappingRows.value, mappingPage))

function dash(value: string) {
  return value === '' ? '—' : value
}

const processHelper = createColumnHelper<ReferentialProcess>()
const processColumns: ColumnDef<ReferentialProcess>[] = [
  processHelper.accessor('pl3Code', { header: 'PL3 code' }),
  processHelper.accessor((row) => dash(row.level3), { id: 'level3', header: 'Level 3' }),
  processHelper.accessor((row) => dash(row.domain), { id: 'domain', header: 'Domain' }),
  processHelper.accessor((row) => dash(row.pl1), { id: 'pl1', header: 'PL1' }),
  processHelper.accessor((row) => dash(row.pl2), { id: 'pl2', header: 'PL2' }),
  processHelper.accessor((row) => dash(row.applicability), {
    id: 'applicability',
    header: 'RST Applicability',
  }),
  processHelper.accessor((row) => dash(row.status), { id: 'status', header: 'Status' }),
]

const countryHelper = createColumnHelper<ReferentialCountry>()
const countryColumns: ColumnDef<ReferentialCountry>[] = [
  countryHelper.accessor('title', { header: 'Country' }),
  countryHelper.accessor((row) => dash(row.status), { id: 'status', header: 'Status' }),
]

const mappingHelper = createColumnHelper<ReferentialMapping>()
const mappingColumns: ColumnDef<ReferentialMapping>[] = [
  mappingHelper.accessor((row) => dash(row.carrier), { id: 'carrier', header: 'Carrier' }),
  mappingHelper.accessor((row) => dash(row.customerCountry), {
    id: 'customerCountry',
    header: 'Customer Country',
  }),
  mappingHelper.accessor((row) => dash(row.convertedCountry), {
    id: 'convertedCountry',
    header: 'Converted Country',
  }),
]

function formatWhen(value: string | null | undefined) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString()
}

function sourceLine(snapshot: ReferentialSnapshot<unknown> | undefined) {
  if (!snapshot) return ''
  const loaded = formatWhen(snapshot.loadedAt)
  if (snapshot.fileName) {
    const modified = snapshot.modifiedAt ? ` · modified ${formatWhen(snapshot.modifiedAt)}` : ''
    return `${snapshot.fileName}${modified} · loaded ${loaded}`
  }
  return `${snapshot.label} · loaded ${loaded}`
}

function toastLoadError(error: unknown) {
  toast.error(error instanceof Error ? error.message : 'The list could not be loaded.')
}

watch(
  () => processQuery.isError.value,
  (isError) => {
    if (isError) toastLoadError(processQuery.error.value)
  },
)
watch(
  () => countryQuery.isError.value,
  (isError) => {
    if (isError) toastLoadError(countryQuery.error.value)
  },
)
watch(
  () => mappingQuery.isError.value,
  (isError) => {
    if (isError) toastLoadError(mappingQuery.error.value)
  },
)
</script>

<template>
  <Card>
    <CardContent class="grid min-w-0 gap-4">
    <p class="text-sm text-muted-foreground">
      Reference lists used when Timesheet and SKPI rows are checked. This view is read-only.
    </p>
    <TabStrip v-model="tab" :tabs="tabs" />

    <template v-if="tab === 'process'">
      <div class="flex flex-wrap gap-3">
        <Field class="w-auto">
        <FieldLabel>Search</FieldLabel>
          <Input
            v-model="processFilters.q"
            class="w-[280px]"
            placeholder="PL3 code, Level 3, Domain, PL1, or PL2"
          />
        </Field>
        <Field class="w-auto">
        <FieldLabel>RST Applicability</FieldLabel>
          <NativeSelect v-model="processFilters.applicability" class="w-[140px]">
            <option value="all">All</option>
            <option value="yes">Yes</option>
            <option value="no">No</option>
          </NativeSelect>
        </Field>
        <Field class="w-auto">
        <FieldLabel>Status</FieldLabel>
          <NativeSelect v-model="processFilters.status" class="w-[140px]">
            <option value="all">All</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </NativeSelect>
        </Field>
      </div>
      <p v-if="processQuery.data.value" class="text-sm text-muted-foreground">
        {{ sourceLine(processQuery.data.value) }}
      </p>
      <ListLoading v-if="processQuery.isPending.value" />
      <template v-else-if="processQuery.data.value">
        <DataTable
          resizable
          :column-layout-key="COLUMN_LAYOUT.referentialProcesses"
          :columns="processColumns"
          :data="processPageRows"
          empty-text="No processes match."
        />
        <TablePager
          v-if="processRows.length > 0"
          :total="processRows.length"
          :page="processPage.page"
          :page-size="processPage.pageSize"
          label="rows"
          @update:page="processPage.page = $event"
          @update:page-size="
            (size) => {
              processPage.pageSize = size
              processPage.page = 1
            }
          "
        />
      </template>
    </template>

    <template v-else-if="tab === 'country'">
      <div class="flex flex-wrap gap-3">
        <Field class="w-auto">
        <FieldLabel>Search</FieldLabel>
          <Input v-model="countryFilters.q" class="w-[240px]" placeholder="Country" />
        </Field>
        <Field class="w-auto">
        <FieldLabel>Status</FieldLabel>
          <NativeSelect v-model="countryFilters.status" class="w-[140px]">
            <option value="all">All</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </NativeSelect>
        </Field>
      </div>
      <p v-if="countryQuery.data.value" class="text-sm text-muted-foreground">
        {{ sourceLine(countryQuery.data.value) }}
      </p>
      <ListLoading v-if="countryQuery.isPending.value" />
      <template v-else-if="countryQuery.data.value">
        <DataTable
          resizable
          :column-layout-key="COLUMN_LAYOUT.referentialCountries"
          :columns="countryColumns"
          :data="countryPageRows"
          empty-text="No countries match."
        />
        <TablePager
          v-if="countryRows.length > 0"
          :total="countryRows.length"
          :page="countryPage.page"
          :page-size="countryPage.pageSize"
          label="rows"
          @update:page="countryPage.page = $event"
          @update:page-size="
            (size) => {
              countryPage.pageSize = size
              countryPage.page = 1
            }
          "
        />
      </template>
    </template>

    <template v-else>
      <div class="flex flex-wrap gap-3">
        <Field class="w-auto">
        <FieldLabel>Carrier</FieldLabel>
          <Input v-model="mappingFilters.carrier" class="w-[180px]" />
        </Field>
        <Field class="w-auto">
        <FieldLabel>Customer Country</FieldLabel>
          <Input v-model="mappingFilters.customerCountry" class="w-[180px]" />
        </Field>
        <Field class="w-auto">
        <FieldLabel>Converted Country</FieldLabel>
          <Input v-model="mappingFilters.convertedCountry" class="w-[180px]" />
        </Field>
      </div>
      <p v-if="mappingQuery.data.value" class="text-sm text-muted-foreground">
        {{ sourceLine(mappingQuery.data.value) }}
      </p>
      <ListLoading v-if="mappingQuery.isPending.value" />
      <template v-else-if="mappingQuery.data.value">
        <DataTable
          resizable
          :column-layout-key="COLUMN_LAYOUT.referentialMappings"
          :columns="mappingColumns"
          :data="mappingPageRows"
          empty-text="No mappings match."
        />
        <TablePager
          v-if="mappingRows.length > 0"
          :total="mappingRows.length"
          :page="mappingPage.page"
          :page-size="mappingPage.pageSize"
          label="rows"
          @update:page="mappingPage.page = $event"
          @update:page-size="
            (size) => {
              mappingPage.pageSize = size
              mappingPage.page = 1
            }
          "
        />
      </template>
    </template>
    </CardContent>
  </Card>
</template>
