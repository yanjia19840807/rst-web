<script setup lang="ts">
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

defineProps<{ lines: string[] }>()
</script>

<template>
  <span v-if="!lines.length">—</span>
  <div v-else-if="lines.length === 1" class="truncate" :title="lines[0]">{{ lines[0] }}</div>
  <Popover v-else>
    <PopoverTrigger as-child>
      <button
        type="button"
        class="group/details flex w-full min-w-0 items-center gap-2 text-left"
        :aria-label="`Show all ${lines.length} details`"
      >
        <span class="truncate">{{ lines[0] }}</span>
        <span class="shrink-0 text-primary underline-offset-4 group-hover/details:underline">
          +{{ lines.length - 1 }} more
        </span>
      </button>
    </PopoverTrigger>
    <PopoverContent align="start" class="max-h-80 w-96 overflow-y-auto p-3">
      <ul class="space-y-1.5">
        <li v-for="(line, index) in lines" :key="index" class="break-words">{{ line }}</li>
      </ul>
    </PopoverContent>
  </Popover>
</template>
