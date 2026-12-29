<script setup lang="ts">
import { computed } from 'vue'

import MetricCard from '@/features/governance-reports/components/MetricCard.vue'
import { formatInstant } from '@/lib/datetime'

import { useSystemOverviewQuery } from '../queries'
import ConnectionsCard from './ConnectionsCard.vue'
import OperationsChart from './OperationsChart.vue'

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
const overviewQuery = useSystemOverviewQuery(timeZone)
const overview = computed(() => overviewQuery.data.value)

const versions = computed(() => [
  { label: 'Application version', value: overview.value?.appVersion || '—' },
  { label: 'Built', value: formatInstant(overview.value?.builtAt, timeZone) },
  {
    label: 'Database version',
    value: overview.value?.databaseVersion ? `V${overview.value.databaseVersion}` : '—',
  },
])
</script>

<template>
  <div class="grid min-w-0 gap-4">
    <!-- Always drawn, with dashes until loaded, so the table below does not jump. -->
    <div class="grid gap-4 sm:grid-cols-3">
      <MetricCard
        v-for="item in versions"
        :key="item.label"
        :label="item.label"
        :value="item.value"
      />
    </div>
    <ConnectionsCard />
    <p v-if="overviewQuery.isError.value" class="text-destructive">
      {{ overviewQuery.error.value?.message || 'Could not load the system overview.' }}
    </p>
    <OperationsChart v-else-if="overview" :operations="overview.operations" />
  </div>
</template>
