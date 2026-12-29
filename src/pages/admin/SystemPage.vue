<script setup lang="ts">
import { computed } from 'vue'
import { RouterView, useRoute, useRouter } from 'vue-router'

import TabStrip from '@/components/TabStrip.vue'
import { useReloadAfterRestore } from '@/features/admin/useReloadAfterRestore'

const tabs = [
  { key: 'admin-system-overview', label: 'Overview' },
  { key: 'admin-audit', label: 'Audit log' },
  { key: 'admin-database', label: 'Database' },
] as const

type TabKey = (typeof tabs)[number]['key']

const route = useRoute()
const router = useRouter()
const current = computed(() => String(route.name) as TabKey)

useReloadAfterRestore()

function open(name: TabKey) {
  if (name !== current.value) void router.push({ name })
}
</script>

<template>
  <div class="flex min-w-0 flex-col gap-4">
    <TabStrip :tabs="tabs" :model-value="current" @update:model-value="open" />
    <RouterView />
  </div>
</template>
