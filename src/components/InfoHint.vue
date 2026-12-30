<script setup lang="ts">
import { Info } from '@lucide/vue'

import { infoHintButtonClass, infoHintIconClass } from '@/components/ui/alert'
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '@/components/ui/popover'

defineProps<{
  title: string
  description: string
}>()
</script>

<template>
  <Popover>
    <PopoverTrigger as-child>
      <button
        type="button"
        :class="infoHintButtonClass"
        :aria-label="`${title} info`"
      >
        <Info :class="infoHintIconClass" />
        <span class="sr-only">{{ title }} info</span>
      </button>
    </PopoverTrigger>
    <PopoverContent align="start" class="w-80 gap-2.5 p-3">
      <PopoverHeader class="gap-1">
        <PopoverTitle>{{ title }}</PopoverTitle>
        <PopoverDescription class="text-xs leading-relaxed">
          {{ description }}
        </PopoverDescription>
      </PopoverHeader>
    </PopoverContent>
  </Popover>
</template>
