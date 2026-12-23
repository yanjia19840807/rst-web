<script setup lang="ts">
import { Field, FieldLabel } from '@/components/ui/field'

defineProps<{ label: string }>()
</script>

<template>
  <Field class="w-auto">
    <FieldLabel>{{ label }}</FieldLabel>
    <slot />
  </Field>
</template>
