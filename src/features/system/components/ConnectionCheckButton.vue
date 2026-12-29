<script setup lang="ts">
import { toast } from 'vue-sonner'

import { Button } from '@/components/ui/button'

import { useCheckConnectionMutation } from '../queries'
import type { Connection } from '../types'

const props = defineProps<{
  connection: Connection
}>()

// One per row, so each shows its own progress.
const check = useCheckConnectionMutation()

function run() {
  check.mutate(props.connection.id, {
    onError: (error) => toast.error(error.message || 'Could not check the connection.'),
  })
}
</script>

<template>
  <Button
    variant="link"
    class="h-auto px-0"
    :aria-label="`Check ${connection.name}`"
    :disabled="connection.status === 'NOT_USED'"
    :loading="check.isPending.value"
    @click="run"
  >
    Check
  </Button>
</template>
