<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { FieldVariants } from '.'
import { computed } from 'vue'
import { cn } from '@/lib/utils'
import { fieldVariants } from '.'

const props = withDefaults(defineProps<{
  class?: HTMLAttributes['class']
  orientation?: FieldVariants['orientation']
}>(), {
  orientation: 'vertical',
})

const stretchChildren = computed(() => {
  const value = props.class
  if (typeof value !== 'string') return true
  return !value.split(/\s+/).includes('w-auto')
})
</script>

<template>
  <div
    role="group"
    data-slot="field"
    :data-orientation="orientation"
    :class="cn(
      fieldVariants({ orientation }),
      stretchChildren && '*:w-full',
      props.class,
    )"
  >
    <slot />
  </div>
</template>
