<script setup lang="ts">
import { computed, ref } from 'vue'
import { toast } from 'vue-sonner'

import ListLoading from '@/components/ListLoading.vue'
import { Badge, type BadgeVariants } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatInstant } from '@/lib/datetime'

import { useCheckAgainMutation, useConnectionsQuery } from '../queries'
import type { ConnectionStatus, MailStatus } from '../types'
import ConnectionCheckButton from './ConnectionCheckButton.vue'
import TestMailDialog from './TestMailDialog.vue'

type Variant = NonNullable<BadgeVariants['variant']>

const STATUS: Record<ConnectionStatus | MailStatus, { label: string; variant: Variant }> = {
  AVAILABLE: { label: 'Available', variant: 'success' },
  UNAVAILABLE: { label: 'Unavailable', variant: 'destructive' },
  NOT_USED: { label: 'Not used', variant: 'outline' },
  NOT_TESTED: { label: 'Not tested', variant: 'outline' },
  ACCEPTED: { label: 'Accepted', variant: 'success' },
  FAILED: { label: 'Failed', variant: 'destructive' },
  UNKNOWN: { label: 'Unknown', variant: 'warning' },
}

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone

const connectionsQuery = useConnectionsQuery()
const checkAgain = useCheckAgainMutation()
const mailDialogOpen = ref(false)

const items = computed(() => connectionsQuery.data.value?.items ?? [])
const mail = computed(() => connectionsQuery.data.value?.mail)

const mailDetails = computed(() => {
  const state = mail.value
  if (!state) return ''
  const sent = state.recipient ? `Sent to ${state.recipient}.` : ''
  if (state.status === 'ACCEPTED') {
    return `${sent} Accepted by the mail service; check the inbox to confirm delivery.`
  }
  if (state.status === 'FAILED') return `${state.message ?? ''} Recipient: ${state.recipient}.`
  return state.message ?? ''
})

function when(value?: string | null) {
  return formatInstant(value, timeZone, { seconds: true, zoneLabel: false })
}

function failed(error: unknown, fallback: string) {
  toast.error(error instanceof Error ? error.message : fallback)
}

function recheck() {
  checkAgain.mutate(undefined, {
    onError: (error) => failed(error, 'Could not check the connections.'),
  })
}
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>Connections</CardTitle>
      <CardDescription>
        Available means RST can reach it now, not that new data has arrived.
      </CardDescription>
      <CardAction>
        <Button variant="outline" :loading="checkAgain.isPending.value" @click="recheck">
          Check again
        </Button>
      </CardAction>
    </CardHeader>
    <CardContent>
      <ListLoading v-if="connectionsQuery.isPending.value" />
      <p v-else-if="!connectionsQuery.data.value" class="text-destructive">
        {{ connectionsQuery.error.value?.message || 'Could not check the connections.' }}
      </p>
      <Table v-else>
        <TableHeader>
          <TableRow>
            <TableHead>Connection</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Response time</TableHead>
            <TableHead>Checked at</TableHead>
            <TableHead>Details</TableHead>
            <TableHead>Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow v-for="item in items" :key="item.id" :data-connection="item.id">
            <TableCell class="font-medium">{{ item.name }}</TableCell>
            <TableCell>
              <Badge :variant="STATUS[item.status].variant">{{ STATUS[item.status].label }}</Badge>
            </TableCell>
            <TableCell>{{ item.latencyMs == null ? '—' : `${item.latencyMs} ms` }}</TableCell>
            <TableCell>{{ item.status === 'NOT_USED' ? '—' : when(item.checkedAt) }}</TableCell>
            <TableCell class="whitespace-normal text-muted-foreground">
              {{ item.message || '' }}
            </TableCell>
            <TableCell>
              <ConnectionCheckButton :connection="item" />
            </TableCell>
          </TableRow>
          <TableRow v-if="mail" data-connection="email">
            <TableCell class="font-medium">Email</TableCell>
            <TableCell>
              <Badge :variant="STATUS[mail.status].variant">{{ STATUS[mail.status].label }}</Badge>
            </TableCell>
            <TableCell>—</TableCell>
            <TableCell>{{ when(mail.testedAt) }}</TableCell>
            <TableCell class="whitespace-normal text-muted-foreground">
              {{ mailDetails }}
            </TableCell>
            <TableCell>
              <Button
                variant="link"
                class="h-auto px-0"
                :disabled="mail.status === 'NOT_USED'"
                @click="mailDialogOpen = true"
              >
                Send test email
              </Button>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </CardContent>
    <TestMailDialog
      v-model:open="mailDialogOpen"
      :suggested="connectionsQuery.data.value?.testRecipient"
    />
  </Card>
</template>
