<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import PageActions from '@/components/PageActions.vue'
import TabStrip from '@/components/TabStrip.vue'
import { Button } from '@/components/ui/button'
import { useSessionStore } from '@/auth/session'
import DomainHeadsDialog from '@/features/domain-heads/components/DomainHeadsDialog.vue'
import TimesheetSync from '@/features/timesheet-sync/components/TimesheetSync.vue'

import CenterSourceDialog from './CenterSourceDialog.vue'
import CurrentData from './CurrentData.vue'
import InterimSources from './InterimSources.vue'
import ReferentialData from './ReferentialData.vue'
import { readyToSwitch } from '../centerSwitch'
import { useCenterSourcesQuery } from '../queries'

type SourceTab = 'timesheet' | 'interim' | 'current' | 'referential' | 'roles'

const session = useSessionStore()
const sourcesQuery = useCenterSourcesQuery()
const centerScoped = computed(() => session.roles.includes('LOCAL_TRANSFORMATION_HEAD'))
const ownCenter = computed(() => session.user?.center?.trim() ?? '')
const ownMode = computed(
  () => sourcesQuery.data.value?.find((row) => row.center === ownCenter.value)?.mode,
)
const tab = ref<SourceTab>(centerScoped.value ? 'current' : 'timesheet')
const centerSourceOpen = ref(false)
const readyCount = computed(() => (sourcesQuery.data.value ?? []).filter(readyToSwitch).length)

const tabs = computed(() => {
  const items: Array<{ key: SourceTab; label: string }> = []
  if (!centerScoped.value || ownMode.value === 'TIMESHEET') {
    items.push({ key: 'timesheet', label: 'Timesheet' })
  }
  if (!centerScoped.value) {
    items.push({ key: 'interim', label: 'MyHR & SKPI' })
  }
  items.push({ key: 'referential', label: 'Referential' })
  items.push({ key: 'roles', label: 'Center Roles' })
  items.push({ key: 'current', label: 'Current data' })
  return items
})

watch(tabs, (items) => {
  if (!items.some((item) => item.key === tab.value)) {
    tab.value = items[0]?.key ?? 'current'
  }
})
</script>

<template>
  <div class="grid min-w-0 gap-4">
    <PageActions v-if="!centerScoped">
      <Button variant="outline" @click="centerSourceOpen = true">
        Center source<template v-if="readyCount"> ({{ readyCount }} ready to switch)</template>
      </Button>
    </PageActions>

    <TabStrip v-model="tab" :tabs="tabs" />

    <div v-if="tabs.some((item) => item.key === 'timesheet')" v-show="tab === 'timesheet'">
      <TimesheetSync
        :active="tab === 'timesheet'"
        :show-center-roles="false"
        :lock-center="centerScoped ? ownCenter : ''"
        :show-alerts="!centerScoped"
        :allow-upload="!centerScoped || ownMode === 'TIMESHEET'"
      />
    </div>
    <div v-if="tabs.some((item) => item.key === 'interim')" v-show="tab === 'interim'">
      <InterimSources :active="tab === 'interim'" />
    </div>
    <div v-show="tab === 'referential'">
      <ReferentialData :active="tab === 'referential'" />
    </div>
    <div v-show="tab === 'roles'">
      <DomainHeadsDialog embedded :visible="tab === 'roles'" />
    </div>
    <div v-show="tab === 'current'">
      <CurrentData :active="tab === 'current'" :lock-center="centerScoped ? ownCenter : ''" />
    </div>

    <CenterSourceDialog v-if="!centerScoped" v-model:open="centerSourceOpen" />
  </div>
</template>
