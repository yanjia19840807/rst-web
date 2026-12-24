<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import ListLoading from '@/components/ListLoading.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

import { useToolkitScopeAgentsQuery } from '../api/queries'
import { scopeAgentsEmptyText, scopeAgentsHint } from '../scopeAgentsText'

const props = defineProps<{
  center: string
  supervisorPositionId: string
  pl3Code: string
}>()

const open = ref(false)
const ready = computed(
  () => Boolean(props.center && props.supervisorPositionId && props.pl3Code),
)
const query = useToolkitScopeAgentsQuery(
  () => props.center,
  () => props.supervisorPositionId,
  () => props.pl3Code,
)
const view = computed(() => query.data.value)
const agents = computed(() => view.value?.agents ?? [])
const loading = computed(() => ready.value && query.isPending.value)
const emptyText = computed(() => {
  if (!ready.value) return scopeAgentsEmptyText(undefined, false)
  if (query.isError.value) return 'Could not load Agents for this Toolkit.'
  if (agents.value.length) return ''
  return scopeAgentsEmptyText(view.value, true)
})
const countLabel = computed(() => {
  if (!ready.value) return '—'
  if (loading.value) return '…'
  if (query.isError.value) return '—'
  return String(agents.value.length)
})
const statusText = computed(() => {
  if (!ready.value) return 'Select PL3 to see Agents who can use this Toolkit.'
  if (loading.value) return 'Loading Agents…'
  if (query.isError.value) return 'Could not load Agents for this Toolkit.'
  if (agents.value.length) {
    return `${agents.value.length === 1 ? 'Agent' : 'Agents'} in current scope`
  }
  return emptyText.value
})

watch(
  () => [props.center, props.supervisorPositionId, props.pl3Code],
  () => {
    open.value = false
  },
)
</script>

<template>
  <Card class="h-full">
    <CardHeader>
      <div>
        <CardTitle>Agents who can use this Toolkit</CardTitle>
        <p class="mt-1 text-xs text-muted-foreground">
          {{ scopeAgentsHint() }}
        </p>
      </div>
    </CardHeader>
    <CardContent class="grid gap-4">
      <div>
        <p class="text-3xl font-semibold tracking-tight">{{ countLabel }}</p>
        <p class="mt-1 text-sm text-muted-foreground">{{ statusText }}</p>
      </div>
      <Button variant="ghost" class="w-fit" :disabled="!ready" @click="open = true">
        View Agents
      </Button>
    </CardContent>
  </Card>

  <Dialog v-model:open="open">
    <DialogContent
      class="flex max-h-[80vh] w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl"
    >
      <DialogHeader class="mx-0 mt-0 shrink-0 rounded-none py-4 pl-6 pr-12">
        <DialogTitle>Agents who can use this Toolkit</DialogTitle>
        <DialogDescription>
          {{ scopeAgentsHint() }}
        </DialogDescription>
      </DialogHeader>

      <div class="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        <ListLoading v-if="loading" class="h-24" />
        <div v-else class="min-w-0 overflow-x-auto rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Agent</TableHead>
                <TableHead>CCGID</TableHead>
                <TableHead>Position</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow v-for="agent in agents" :key="`${agent.ccgid}-${agent.positionId}`">
                <TableCell>{{ agent.name || agent.ccgid }}</TableCell>
                <TableCell>{{ agent.ccgid }}</TableCell>
                <TableCell>{{ agent.positionId }}</TableCell>
              </TableRow>
              <TableRow v-if="!agents.length">
                <TableCell colspan="3" class="h-20 text-center text-muted-foreground italic">
                  {{ emptyText }}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </div>

      <DialogFooter class="mx-0 mt-0 mb-0 shrink-0 rounded-none px-5 py-3">
        <Button variant="outline" @click="open = false">Close</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
