<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { computed } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'

import { Button } from '@/components/ui/button'

const props = defineProps<{
  destructive?: boolean
  disabled?: boolean
  loading?: boolean
  title?: string
  to?: RouteLocationRaw
  class?: HTMLAttributes['class']
}>()

const isLink = computed(() => Boolean(props.to) && !props.disabled && !props.loading)
</script>

<template>
  <Button
    :as="isLink ? RouterLink : 'button'"
    :to="isLink ? to : undefined"
    :variant="destructive ? 'link-destructive' : 'link'"
    :disabled="disabled"
    :loading="loading"
    :title="title"
    :class="['h-auto px-0 py-0', props.class]"
  >
    <slot />
  </Button>
</template>
