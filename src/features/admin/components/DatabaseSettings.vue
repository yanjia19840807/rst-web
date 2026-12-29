<script setup lang="ts">
import { computed } from 'vue'

import ListLoading from '@/components/ListLoading.vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'

import { useDatabaseOverviewQuery } from '../queries'
import BackupCard from './BackupCard.vue'
import RestoreCard from './RestoreCard.vue'

const overviewQuery = useDatabaseOverviewQuery()
const overview = computed(() => overviewQuery.data.value)
const running = computed(() => overview.value?.latest?.state === 'RUNNING')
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
