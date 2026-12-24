<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import ToolkitDetail from '@/features/toolkit-management/components/ToolkitDetail.vue'

const route = useRoute()
const toolkitId = computed(() => String(route.params.id ?? ''))
</script>

<template>
  <ToolkitDetail :toolkit-id="toolkitId" />
</template>
