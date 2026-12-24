<script setup lang="ts">
import { watchDebounced } from '@vueuse/core'
import { computed, reactive, ref, watch } from 'vue'
import { toast } from 'vue-sonner'
import { createColumnHelper, type ColumnDef } from '@tanstack/vue-table'

import ListLoading from '@/components/ListLoading.vue'
import TabStrip from '@/components/TabStrip.vue'
import TablePager from '@/components/TablePager.vue'
import TableTextLink from '@/components/TableTextLink.vue'
import { Card, CardContent } from '@/components/ui/card'
import { COLUMN_LAYOUT } from '@/components/ui/data-table/columnSizingStorage'
import { DataTable } from '@/components/ui/data-table'
import { Input } from '@/components/ui/input'
import { Field, FieldLabel } from '@/components/ui/field'
import { NativeSelect } from '@/components/ui/native-select'
import { triggerDownload } from '@/features/exercise-management/downloadBlob'
import { formatCivilDate } from '@/lib/datetime'
import {
  useTimesheetSnapshotKpisQuery,
  useTimesheetSnapshotOccupanciesQuery,
  useTimesheetSnapshotPeopleQuery,
  useTimesheetSnapshotPositionsQuery,
  useTimesheetSnapshotScopesQuery,
} from '@/features/timesheet-sync/api/queries'
import {
  createSnapshotKpiColumns,
  createSnapshotOccupancyColumns,
  createSnapshotPersonColumns,
  createSnapshotPositionColumns,
  createSnapshotScopeColumns,
} from '@/features/timesheet-sync/components/timesheetSnapshotColumns'
import '@/components/ui/data-table/types'

import { sourceDataApi } from '../api'
import { sourceKindLabel } from '../labels'
import {
  useCenterSourcesQuery,
  useCurrentSourceQuery,
  useSourceDeliveryHcQuery,
  useSourcePeopleQuery,
  useSourcePositionsQuery,
  useSourceProcessesQuery,
  useSourceSeatsQuery,
} from '../queries'
import type {
  SourceDeliveryHc,
  SourceFile,
  SourcePerson,
  SourcePosition,
  SourceProcess,
  SourceSeat,
} from '../types'

type TableTab = 'people' | 'positions' | 'seats' | 'process' | 'hc'

const QUERY_DEBOUNCE_MS = 300

function pageState() {
  return { page: 1, pageSize: 10 }
}

function bindDebouncedQuery(
  read: () => string[],
  current: () => string[],
  write: (values: string[]) => void,
  resetPage: () => void,
) {
  watchDebounced(
    read,
    (values) => {
      const next = values.map((value) => value.trim())
      if (next.every((value, index) => value === current()[index])) return
      write(next)
      resetPage()
    },
    { debounce: QUERY_DEBOUNCE_MS },
  )
}

const props = withDefaults(defineProps<{ lockCenter?: string; active?: boolean }>(), {
  lockCenter: '',
  active: true,
})

const centersQuery = useCenterSourcesQuery()
const center = ref('')
const tab = ref<TableTab>('people')
const people = reactive({ q: '', applied: '', ...pageState() })
const positions = reactive({ q: '', applied: '', ...pageState() })
const seats = reactive({ q: '', applied: '', ...pageState() })
const processList = reactive({
  q: '',
  appliedQ: '',
  supervisor: '',
  pl3: '',
  appliedSupervisor: '',
  appliedPl3: '',
  ...pageState(),
})
const hcList = reactive({
  supervisor: '',
  pl3: '',
  code: '',
  carrier: '',
  site: '',
  country: '',
  appliedSupervisor: '',
  appliedPl3: '',
  appliedCode: '',
  appliedCarrier: '',
  appliedSite: '',
  appliedCountry: '',
  ...pageState(),
})

bindDebouncedQuery(
  () => [people.q],
  () => [people.applied],
  ([q]) => {
    people.applied = q ?? ''
  },
  () => {
    people.page = 1
  },
)
bindDebouncedQuery(
  () => [positions.q],
  () => [positions.applied],
  ([q]) => {
    positions.applied = q ?? ''
  },
  () => {
    positions.page = 1
  },
)
bindDebouncedQuery(
  () => [seats.q],
  () => [seats.applied],
  ([q]) => {
    seats.applied = q ?? ''
  },
  () => {
    seats.page = 1
  },
)
bindDebouncedQuery(
  () => [processList.q],
  () => [processList.appliedQ],
  ([q]) => {
    processList.appliedQ = q ?? ''
  },
  () => {
    processList.page = 1
  },
)
bindDebouncedQuery(
  () => [processList.supervisor, processList.pl3],
  () => [processList.appliedSupervisor, processList.appliedPl3],
  ([supervisor, pl3]) => {
    processList.appliedSupervisor = supervisor ?? ''
    processList.appliedPl3 = pl3 ?? ''
  },
  () => {
    processList.page = 1
  },
)
bindDebouncedQuery(
  () => [hcList.supervisor, hcList.pl3],
  () => [hcList.appliedSupervisor, hcList.appliedPl3],
  ([supervisor, pl3]) => {
    hcList.appliedSupervisor = supervisor ?? ''
    hcList.appliedPl3 = pl3 ?? ''
  },
  () => {
    hcList.page = 1
  },
)
bindDebouncedQuery(
  () => [hcList.code, hcList.carrier, hcList.site, hcList.country],
  () => [hcList.appliedCode, hcList.appliedCarrier, hcList.appliedSite, hcList.appliedCountry],
  ([code, carrier, site, country]) => {
    hcList.appliedCode = code ?? ''
    hcList.appliedCarrier = carrier ?? ''
    hcList.appliedSite = site ?? ''
    hcList.appliedCountry = country ?? ''
  },
  () => {
    hcList.page = 1
  },
)

watch(
  () => [props.lockCenter, centersQuery.data.value] as const,
  ([locked, rows]) => {
    if (locked) {
      center.value = locked
      return
    }
    if (!center.value && rows?.length === 1) center.value = rows[0]?.center ?? ''
  },
  { immediate: true },
)

watch(center, () => {
  people.page = 1
  positions.page = 1
  seats.page = 1
  processList.page = 1
  hcList.page = 1
})

const currentQuery = useCurrentSourceQuery(center, () => props.active)
const mode = computed(() => currentQuery.data.value?.mode)
const isTimesheet = computed(() => mode.value === 'TIMESHEET')
const isInterim = computed(() => mode.value === 'MYHR_SKPI')
const files = computed(() => currentQuery.data.value?.files ?? [])

function queryText(value: string) {
  return value || undefined
}

const peopleQuery = computed(() => ({
  center: center.value,
  q: queryText(people.applied),
  page: people.page,
  pageSize: people.pageSize,
}))
const positionsQuery = computed(() => ({
  center: center.value,
  q: queryText(positions.applied),
  page: positions.page,
  pageSize: positions.pageSize,
}))
const seatsQuery = computed(() => ({
  center: center.value,
  q: queryText(seats.applied),
  page: seats.page,
  pageSize: seats.pageSize,
}))
const interimProcessQuery = computed(() => ({
  center: center.value,
  q: queryText(processList.appliedQ),
  page: processList.page,
  pageSize: processList.pageSize,
}))
const timesheetProcessQuery = computed(() => ({
  center: center.value || undefined,
  supervisor: queryText(processList.appliedSupervisor),
  pl3Code: queryText(processList.appliedPl3),
  page: processList.page,
  pageSize: processList.pageSize,
}))
const timesheetHcQuery = computed(() => ({
  center: center.value || undefined,
  supervisor: queryText(hcList.appliedSupervisor),
  pl3Code: queryText(hcList.appliedPl3),
  page: hcList.page,
  pageSize: hcList.pageSize,
}))
const interimHcQuery = computed(() => ({
  center: center.value,
  pl3Code: queryText(hcList.appliedCode),
  carrier: queryText(hcList.appliedCarrier),
  site: queryText(hcList.appliedSite),
  customerCountry: queryText(hcList.appliedCountry),
  page: hcList.page,
  pageSize: hcList.pageSize,
}))

const timesheetPeople = useTimesheetSnapshotPeopleQuery(
  peopleQuery,
  () => props.active && isTimesheet.value && tab.value === 'people',
)
const timesheetPositions = useTimesheetSnapshotPositionsQuery(
  positionsQuery,
  () => props.active && isTimesheet.value && tab.value === 'positions',
)
const timesheetSeats = useTimesheetSnapshotOccupanciesQuery(
  seatsQuery,
  () => props.active && isTimesheet.value && tab.value === 'seats',
)
const timesheetScopes = useTimesheetSnapshotScopesQuery(
  timesheetProcessQuery,
  () => props.active && isTimesheet.value && tab.value === 'process',
)
const timesheetKpis = useTimesheetSnapshotKpisQuery(
  timesheetHcQuery,
  () => props.active && isTimesheet.value && tab.value === 'hc',
)
const interimPeople = useSourcePeopleQuery(
  peopleQuery,
  () => props.active && isInterim.value && tab.value === 'people',
)
const interimPositions = useSourcePositionsQuery(
  positionsQuery,
  () => props.active && isInterim.value && tab.value === 'positions',
)
const interimSeats = useSourceSeatsQuery(
  seatsQuery,
  () => props.active && isInterim.value && tab.value === 'seats',
)
const interimProcesses = useSourceProcessesQuery(
  interimProcessQuery,
  () => props.active && isInterim.value && tab.value === 'process',
)
const interimHc = useSourceDeliveryHcQuery(
  interimHcQuery,
  () => props.active && isInterim.value && tab.value === 'hc',
)

const activePage = computed(() => {
  if (isTimesheet.value) {
    if (tab.value === 'people') return timesheetPeople.data.value
    if (tab.value === 'positions') return timesheetPositions.data.value
    if (tab.value === 'seats') return timesheetSeats.data.value
    if (tab.value === 'process') return timesheetScopes.data.value
    return timesheetKpis.data.value
  }
  if (tab.value === 'people') return interimPeople.data.value
  if (tab.value === 'positions') return interimPositions.data.value
  if (tab.value === 'seats') return interimSeats.data.value
  if (tab.value === 'process') return interimProcesses.data.value
  return interimHc.data.value
})
const pending = computed(() => {
  if (!center.value || currentQuery.isPending.value) return true
  if (isTimesheet.value) {
    if (tab.value === 'people') return timesheetPeople.isPending.value
    if (tab.value === 'positions') return timesheetPositions.isPending.value
    if (tab.value === 'seats') return timesheetSeats.isPending.value
    if (tab.value === 'process') return timesheetScopes.isPending.value
    return timesheetKpis.isPending.value
  }
  if (tab.value === 'people') return interimPeople.isPending.value
  if (tab.value === 'positions') return interimPositions.isPending.value
  if (tab.value === 'seats') return interimSeats.isPending.value
  if (tab.value === 'process') return interimProcesses.isPending.value
  return interimHc.isPending.value
})

const personColumns = createSnapshotPersonColumns()
const positionColumns = createSnapshotPositionColumns()
const seatColumns = createSnapshotOccupancyColumns()
const scopeColumns = createSnapshotScopeColumns()
const kpiColumns = createSnapshotKpiColumns()

function dash(value: string | number | null | undefined) {
  if (value == null || value === '') return '—'
  return String(value)
}

const personHelper = createColumnHelper<SourcePerson>()
const seatHelper = createColumnHelper<SourceSeat>()
const positionHelper = createColumnHelper<SourcePosition>()
const processHelper = createColumnHelper<SourceProcess>()
const hcHelper = createColumnHelper<SourceDeliveryHc>()

const interimPersonColumns: ColumnDef<SourcePerson>[] = [
  personHelper.accessor('ccgid', { header: 'CCGID' }),
  personHelper.accessor('name', { header: 'Name' }),
  personHelper.accessor((row) => dash(row.jobRole), { id: 'jobRole', header: 'Job role' }),
  personHelper.accessor((row) => dash(row.positionId), { id: 'positionId', header: 'Position' }),
  personHelper.accessor((row) => dash(row.roleType), { id: 'roleType', header: 'Role' }),
]
const interimSeatColumns: ColumnDef<SourceSeat>[] = [
  seatHelper.accessor('ccgid', { header: 'CCGID' }),
  seatHelper.accessor('name', { header: 'Name' }),
  seatHelper.accessor((row) => dash(row.positionId), { id: 'positionId', header: 'Position' }),
  seatHelper.accessor((row) => dash(row.roleType), { id: 'roleType', header: 'Role' }),
]
const interimPositionColumns: ColumnDef<SourcePosition>[] = [
  positionHelper.accessor((row) => dash(row.positionId), { id: 'positionId', header: 'Position' }),
  positionHelper.accessor((row) => dash(row.roleType), { id: 'roleType', header: 'Role' }),
  positionHelper.accessor((row) => dash(row.parentPositionId), {
    id: 'parentPositionId',
    header: 'Parent position',
  }),
  positionHelper.accessor((row) => dash(row.parentRoleType), {
    id: 'parentRoleType',
    header: 'Parent role',
  }),
]
const interimProcessColumns: ColumnDef<SourceProcess>[] = [
  processHelper.accessor((row) => dash(row.domain), { id: 'domain', header: 'Domain' }),
  processHelper.accessor((row) => dash(row.pl1), { id: 'pl1', header: 'PL1' }),
  processHelper.accessor((row) => dash(row.pl2), { id: 'pl2', header: 'PL2' }),
  processHelper.accessor('pl3Code', { header: 'PL3 code' }),
  processHelper.accessor((row) => dash(row.pl3Name), { id: 'pl3Name', header: 'PL3' }),
]
const interimHcColumns: ColumnDef<SourceDeliveryHc>[] = [
  hcHelper.accessor('pl3Code', { header: 'PL3 code' }),
  hcHelper.accessor('carrier', { header: 'Carrier' }),
  hcHelper.accessor('site', { header: 'Site' }),
  hcHelper.accessor('customerCountry', { header: 'Country' }),
  hcHelper.accessor((row) => dash(row.hc), { id: 'hc', header: 'Delivery HC' }),
]

const tabs = [
  { key: 'people' as const, label: 'People' },
  { key: 'positions' as const, label: 'Positions' },
  { key: 'seats' as const, label: 'Incumbents' },
  { key: 'process' as const, label: 'Process' },
  { key: 'hc' as const, label: 'Delivery HC' },
]

const activeList = computed(() => {
  if (tab.value === 'positions') return positions
  if (tab.value === 'seats') return seats
  if (tab.value === 'process') return processList
  if (tab.value === 'hc') return hcList
  return people
})

const showKeyword = computed(
  () =>
    Boolean(mode.value) &&
    (tab.value === 'people' ||
      tab.value === 'positions' ||
      tab.value === 'seats' ||
      (isInterim.value && tab.value === 'process')),
)

const keywordPlaceholder = computed(() => {
  if (tab.value === 'people') {
    return isInterim.value
      ? 'CCGID, name, emp ID, email, or job role'
      : 'CCGID, emp ID, name, email, job role, or position'
  }
  if (tab.value === 'positions') {
    return isInterim.value
      ? 'Position, role, occupant, or CCGID'
      : 'Position, role, parent, or occupant'
  }
  if (tab.value === 'seats') return 'CCGID, name, position, or role'
  return 'Domain, PL1, PL2, or PL3'
})

const keywordTarget = computed(() => {
  if (tab.value === 'positions') return positions
  if (tab.value === 'seats') return seats
  if (tab.value === 'process') return processList
  return people
})

const keyword = computed({
  get: () => keywordTarget.value.q,
  set(value: string) {
    keywordTarget.value.q = String(value ?? '')
  },
})

function fileDate(file: SourceFile) {
  if (file.period) return file.period
  return file.syncDate ? formatCivilDate(file.syncDate) : ''
}

const downloadingId = ref<string | null>(null)

async function download(file: SourceFile) {
  if (!file.id || !file.hasSourceFile || downloadingId.value === file.id) return
  downloadingId.value = file.id
  try {
    const result = await sourceDataApi.download(file.id, file.sourceFileName || 'source.xlsx')
    triggerDownload(result.blob, result.filename)
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'File is no longer available.')
  } finally {
    if (downloadingId.value === file.id) downloadingId.value = null
  }
}
</script>

<template>
  <Card>
    <CardContent class="grid min-w-0 gap-4">
    <Field class="w-fit">
        <FieldLabel>Center</FieldLabel>
      <div v-if="lockCenter" class="font-medium">{{ lockCenter }}</div>
      <NativeSelect
        v-else
        :model-value="center"
        class="w-[240px]"
        @update:model-value="center = String($event ?? '')"
      >
        <option value="">Select center</option>
        <option v-for="item in centersQuery.data.value ?? []" :key="item.center" :value="item.center">
          {{ item.center }}
        </option>
      </NativeSelect>
    </Field>

    <ListLoading v-if="centersQuery.isPending.value && !center" />
    <p v-else-if="!center" class="text-sm text-muted-foreground">Select a center.</p>
    <template v-else>
      <div class="grid gap-2 rounded-lg border bg-card px-4 py-3">
        <p class="text-sm text-muted-foreground">
          <template v-if="isTimesheet">
            People, positions, and incumbents come from the current Daily file. Process and Delivery HC
            come from the current Monthly file.
          </template>
          <template v-else-if="isInterim">
            People, positions, and incumbents come from the current MyHR file. Process and Delivery HC
            come from the current SKPI file.
          </template>
        </p>
        <div
          v-for="file in files"
          v-show="!lockCenter || isTimesheet"
          :key="file.kind"
          class="flex flex-wrap items-baseline gap-x-3 text-sm"
        >
          <span class="w-20 font-medium">{{ sourceKindLabel[file.kind] ?? file.kind }}</span>
          <TableTextLink
            v-if="file.id && file.hasSourceFile && file.sourceFileName"
            :loading="downloadingId === file.id"
            @click="download(file)"
          >
            {{ file.sourceFileName }}
          </TableTextLink>
          <span v-else-if="file.sourceFileName">{{ file.sourceFileName }}</span>
          <span v-else class="text-muted-foreground">No current file</span>
          <span v-if="fileDate(file)" class="text-muted-foreground">{{ fileDate(file) }}</span>
        </div>
      </div>

      <TabStrip v-model="tab" :tabs="tabs" />

      <Field v-if="showKeyword" class="w-full max-w-xl">
        <FieldLabel>Search</FieldLabel>
        <Input :key="tab" v-model="keyword" :placeholder="keywordPlaceholder" />
      </Field>
      <div v-else-if="isTimesheet && (tab === 'process' || tab === 'hc')" class="flex flex-wrap gap-3">
        <Field class="w-auto">
        <FieldLabel>Supervisor</FieldLabel>
          <Input
            v-if="tab === 'process'"
            v-model="processList.supervisor"
            class="w-[200px]"
            placeholder="Position or name"
          />
          <Input
            v-else
            v-model="hcList.supervisor"
            class="w-[200px]"
            placeholder="Position or name"
          />
        </Field>
        <Field class="w-auto">
        <FieldLabel>PL3</FieldLabel>
          <Input
            v-if="tab === 'process'"
            v-model="processList.pl3"
            class="w-[200px]"
            placeholder="Code or name"
          />
          <Input v-else v-model="hcList.pl3" class="w-[200px]" placeholder="Code or name" />
        </Field>
      </div>
      <div v-else-if="isInterim && tab === 'hc'" class="flex flex-wrap gap-3">
        <Field class="w-auto">
        <FieldLabel>PL3 code</FieldLabel>
          <Input v-model="hcList.code" class="w-[180px]" />
        </Field>
        <Field class="w-auto">
        <FieldLabel>Carrier</FieldLabel>
          <Input v-model="hcList.carrier" class="w-[180px]" />
        </Field>
        <Field class="w-auto">
        <FieldLabel>Site</FieldLabel>
          <Input v-model="hcList.site" class="w-[180px]" />
        </Field>
        <Field class="w-auto">
        <FieldLabel>Country</FieldLabel>
          <Input v-model="hcList.country" class="w-[180px]" />
        </Field>
      </div>

      <template v-if="isTimesheet">
        <DataTable
          v-if="tab === 'people'"
          resizable
          :column-layout-key="COLUMN_LAYOUT.sourceTimesheetPeople"
          :columns="personColumns"
          :data="timesheetPeople.data.value?.items ?? []"
          :pending="pending"
          empty-text="No people in the current Daily snapshot."
        />
        <DataTable
          v-else-if="tab === 'positions'"
          resizable
          :column-layout-key="COLUMN_LAYOUT.sourceTimesheetPositions"
          :columns="positionColumns"
          :data="timesheetPositions.data.value?.items ?? []"
          :pending="pending"
          empty-text="No positions in the current Daily snapshot."
        />
        <DataTable
          v-else-if="tab === 'seats'"
          resizable
          :column-layout-key="COLUMN_LAYOUT.sourceTimesheetSeats"
          :columns="seatColumns"
          :data="timesheetSeats.data.value?.items ?? []"
          :pending="pending"
          empty-text="No incumbents in the current Daily snapshot."
        />
        <DataTable
          v-else-if="tab === 'process'"
          resizable
          :column-layout-key="COLUMN_LAYOUT.sourceTimesheetProcess"
          :columns="scopeColumns"
          :data="timesheetScopes.data.value?.items ?? []"
          :pending="pending"
          empty-text="No process in the current Monthly snapshot."
        />
        <DataTable
          v-else
          resizable
          :column-layout-key="COLUMN_LAYOUT.sourceTimesheetHc"
          :columns="kpiColumns"
          :data="timesheetKpis.data.value?.items ?? []"
          :pending="pending"
          empty-text="No Delivery HC in the current Monthly snapshot."
        />
      </template>
      <template v-else-if="isInterim">
        <DataTable
          v-if="tab === 'people'"
          resizable
          :column-layout-key="COLUMN_LAYOUT.sourceInterimPeople"
          :columns="interimPersonColumns"
          :data="interimPeople.data.value?.items ?? []"
          :pending="pending"
          empty-text="No people in the current MyHR snapshot."
        />
        <DataTable
          v-else-if="tab === 'positions'"
          resizable
          :column-layout-key="COLUMN_LAYOUT.sourceInterimPositions"
          :columns="interimPositionColumns"
          :data="interimPositions.data.value?.items ?? []"
          :pending="pending"
          empty-text="No positions in the current MyHR snapshot."
        />
        <DataTable
          v-else-if="tab === 'seats'"
          resizable
          :column-layout-key="COLUMN_LAYOUT.sourceInterimSeats"
          :columns="interimSeatColumns"
          :data="interimSeats.data.value?.items ?? []"
          :pending="pending"
          empty-text="No incumbents in the current MyHR snapshot."
        />
        <DataTable
          v-else-if="tab === 'process'"
          resizable
          :column-layout-key="COLUMN_LAYOUT.sourceInterimProcess"
          :columns="interimProcessColumns"
          :data="interimProcesses.data.value?.items ?? []"
          :pending="pending"
          empty-text="No process in the current SKPI snapshot."
        />
        <DataTable
          v-else
          resizable
          :column-layout-key="COLUMN_LAYOUT.sourceInterimHc"
          :columns="interimHcColumns"
          :data="interimHc.data.value?.items ?? []"
          :pending="pending"
          empty-text="No Delivery HC in the current SKPI snapshot."
        />
      </template>

      <TablePager
        v-if="(activePage?.total ?? 0) > 0"
        :total="activePage?.total ?? 0"
        :page="activeList.page"
        :page-size="activeList.pageSize"
        label="rows"
        @update:page="activeList.page = $event"
        @update:page-size="
          (size) => {
            activeList.pageSize = size
            activeList.page = 1
          }
        "
      />
    </template>
    </CardContent>
  </Card>
</template>
