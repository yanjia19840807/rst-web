<script setup lang="ts">
import { computed, watch } from 'vue'

import ListLoading from '@/components/ListLoading.vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'

import { reloadPage } from '../reload'
import { useDatabaseOverviewQuery } from '../queries'
import BackupCard from './BackupCard.vue'
import RestoreCard from './RestoreCard.vue'

const overviewQuery = useDatabaseOverviewQuery()
const overview = computed(() => overviewQuery.data.value)
const running = computed(() => overview.value?.latest?.state === 'RUNNING')

// Every session from before the restore has ended, and cached pages show replaced data.
watch(
  () => overview.value?.latest,
  (latest, previous) => {
    if (previous?.state === 'RUNNING' && latest?.state === 'COMPLETED') reloadPage()
  },
)
</script>

<template>
  <ListLoading v-if="overviewQuery.isPending.value" />
  <Alert v-else-if="!overview" variant="destructive">
    <AlertTitle>Could not load the database state</AlertTitle>
    <AlertDescription>{{ overviewQuery.error.value?.message }}</AlertDescription>
  </Alert>
  <div v-else class="grid gap-4">
    <BackupCard v-if="!running" :version="overview.version" />
    <RestoreCard v-if="overview.restoreEnabled || running" :overview="overview" />
  </div>
</template>
