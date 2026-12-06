<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { toast } from 'vue-sonner'

import ConfirmDialog from '@/components/ConfirmDialog.vue'
import ListLoading from '@/components/ListLoading.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useSessionStore } from '@/auth/session'

import { useSaveDomainHeads } from '../api/mutations'
import { useDomainHeadCentersQuery, useDomainHeadsQuery } from '../api/queries'
import type { DomainHeadStatus } from '../types'
import ApproverSelect from './ApproverSelect.vue'

const open = defineModel<boolean>('open', { default: false })
const props = withDefaults(defineProps<{ embedded?: boolean }>(), { embedded: false })
const active = computed(() => props.embedded || open.value)

function onDialogOpen(value: boolean) {
  if (props.embedded) return
  open.value = value
}

const session = useSessionStore()
const saveMutation = useSaveDomainHeads()

/** LTH (including LTH+ADMIN) uses identity Center; pure ADMIN picks from ACTIVE Person/Scope. */
const usesAdminPicker = computed(
  () => session.roles.includes('ADMIN') && !session.roles.includes('LOCAL_TRANSFORMATION_HEAD'),
)

const selectedCenter = ref('')
const centerError = ref('')
const saveError = ref('')
const pendingCenter = ref<string | null>(null)
const drafts = ref<Record<string, string[]>>({})
const lthDraft = ref<string | null>(null)
const domainFilter = ref('')
const confirmSaveOpen = ref(false)
const confirmSwitchOpen = ref(false)

const centersQuery = useDomainHeadCentersQuery(() => active.value && usesAdminPicker.value)

const queryCenter = computed(() => {
  if (usesAdminPicker.value) return selectedCenter.value.trim() || undefined
  return undefined
})

const pageQuery = useDomainHeadsQuery(
  queryCenter,
  () => active.value && (!usesAdminPicker.value || Boolean(selectedCenter.value.trim())),
)

const page = computed(() => {
  if (usesAdminPicker.value && !selectedCenter.value.trim()) return undefined
  return pageQuery.data.value
})
const loading = computed(
  () =>
    Boolean(selectedCenter.value.trim() || !usesAdminPicker.value) &&
    pageQuery.isPending.value &&
    !pageQuery.data.value,
)
const centers = computed(() => centersQuery.data.value ?? [])

const center = computed(() => {
  if (usesAdminPicker.value) return selectedCenter.value.trim()
  return page.value?.center || session.user?.center || ''
})

const rows = computed(() => {
  const items = page.value?.domains ?? []
  const needle = domainFilter.value.trim().toLowerCase()
  return needle
    ? items.filter((row) => row.domain.toLowerCase().includes(needle))
    : items
})

function assigneeIds(row: { assignees?: Array<{ positionId?: string | null }> }) {
  return (row.assignees ?? [])
    .map((item) => item.positionId)
    .filter((id): id is string => Boolean(id))
}

function sameIds(left: string[], right: string[]) {
  return left.length === right.length && left.every((id, index) => id === right[index])
}

const dirtyMappings = computed(() => {
  if (!page.value) return []
  return page.value.domains
    .filter((row) => {
      const current = assigneeIds(row)
      const draft = drafts.value[row.domain]
      return draft !== undefined && !sameIds(draft, current)
    })
    .map((row) => ({
      domain: row.domain,
      positionIds: drafts.value[row.domain] ?? [],
    }))
})

const lthDirty = computed(() => {
  const current = page.value?.lth?.positionId ?? null
  return lthDraft.value !== current
})

const dirty = computed(() => dirtyMappings.value.length > 0 || lthDirty.value)

watch(
  () => page.value,
  (value) => {
    if (!value) {
      drafts.value = {}
      lthDraft.value = null
      return
    }
    const next: Record<string, string[]> = {}
    for (const row of value.domains) {
      next[row.domain] = assigneeIds(row)
    }
    drafts.value = next
    lthDraft.value = value.lth?.positionId ?? null
  },
  { immediate: true },
)

watch(center, (value) => {
  if (value) centerError.value = ''
})

watch(dirty, (value) => {
  if (value) saveError.value = ''
})

watch(active, (isOpen) => {
  if (!isOpen) {
    domainFilter.value = ''
    centerError.value = ''
    saveError.value = ''
    confirmSaveOpen.value = false
    confirmSwitchOpen.value = false
    pendingCenter.value = null
    return
  }
  if (usesAdminPicker.value && !selectedCenter.value && centers.value.length === 1) {
    selectedCenter.value = centers.value[0] ?? ''
  }
})

watch(
  () => centersQuery.data.value,
  (list) => {
    if (!active.value || !usesAdminPicker.value || selectedCenter.value || !list?.length) return
    if (list.length === 1) selectedCenter.value = list[0] ?? ''
  },
)

watch(
  () => pageQuery.isError.value,
  (isError) => {
    if (isError && active.value) {
      toast.error(
        pageQuery.error.value instanceof Error
          ? pageQuery.error.value.message
          : 'Could not load Center Roles.',
      )
    }
  },
)

function statusLabel(status: DomainHeadStatus) {
  if (status === 'CONFIGURED') return 'Configured'
  if (status === 'STALE') return 'Stale'
  return 'Missing'
}

function emptyMessage() {
  if (usesAdminPicker.value && !selectedCenter.value.trim()) {
    return centers.value.length
      ? 'Select a Center to configure Center Roles.'
      : 'No Center is configured.'
  }
  if (!center.value) return 'Current identity has no Center.'
  if (page.value?.sourceMode === 'MYHR_SKPI' && !page.value.dailyAvailable) {
    return 'No current MyHR people are available for this Center.'
  }
  if (page.value && !page.value.dailyAvailable) {
    return 'No ACTIVE Daily Timesheet snapshot is available.'
  }
  if (page.value && !page.value.monthlyAvailable) {
    return 'No ACTIVE Monthly Timesheet snapshot is available.'
  }
  return page.value?.sourceMode === 'MYHR_SKPI'
    ? 'This Center has no GBS Domain in the current SKPI file.'
    : 'This Center has no GBS Domain in the ACTIVE Monthly Timesheet.'
}

function onCenterChange(next: unknown) {
  const value = String(next ?? '')
  if (value === selectedCenter.value) return
  if (dirty.value) {
    pendingCenter.value = value
    confirmSwitchOpen.value = true
    return
  }
  selectedCenter.value = value
}

function confirmSwitchCenter() {
  if (pendingCenter.value == null) return
  selectedCenter.value = pendingCenter.value
  pendingCenter.value = null
  confirmSwitchOpen.value = false
}

function askSave() {
  if (saveMutation.isPending.value) return
  if (!center.value) {
    saveError.value = ''
    centerError.value = usesAdminPicker.value
      ? 'Select a Center.'
      : 'Current identity has no Center.'
    return
  }
  if (!dirty.value) {
    saveError.value = 'No changes to save.'
    return
  }
  saveError.value = ''
  confirmSaveOpen.value = true
}

async function confirmSave() {
  try {
    const result = await saveMutation.mutateAsync({
      center: usesAdminPicker.value ? center.value : undefined,
      lthPositionId: lthDirty.value ? (lthDraft.value ?? '') : undefined,
      mappings: dirtyMappings.value,
    })
    confirmSaveOpen.value = false
    const remounted = result.remountedCount ?? 0
    toast.success(
      remounted > 0
        ? `Saved. ${remounted} in-flight review${remounted === 1 ? '' : 's'} remounted.`
        : 'Center Roles saved.',
    )
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Could not save Center Roles.')
  }
}
</script>

<template>
  <Dialog :open="embedded || open" :modal="!embedded" @update:open="onDialogOpen">
    <DialogContent
      :inline="embedded"
      :show-close-button="!embedded"
      :class="
        embedded
          ? 'flex min-h-0 flex-col gap-0 overflow-hidden rounded-xl border bg-card'
          : 'flex h-[85vh] w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl'
      "
    >
      <DialogHeader class="mx-0 mt-0 shrink-0 rounded-none px-5 py-4">
        <DialogTitle>Center Roles</DialogTitle>
        <DialogDescription>
          Assign one LTH per Center and one or more Domain Heads per Domain. Saving remounts
          in-flight LTH reviews. Domain Head changes apply the next time a reviewer chooses
          the handler. A review already on a Domain Head is not affected.
        </DialogDescription>
      </DialogHeader>

      <div class="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden px-5 py-4">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <div class="grid gap-1.5 text-sm">
            <span class="text-muted-foreground">Center</span>
            <NativeSelect
              v-if="usesAdminPicker"
              :model-value="selectedCenter"
              class="w-[240px]"
              :aria-invalid="Boolean(centerError)"
              @update:model-value="onCenterChange"
            >
              <option value="">Select center</option>
              <option v-for="item in centers" :key="item" :value="item">{{ item }}</option>
            </NativeSelect>
            <div v-else class="font-medium">{{ center || '—' }}</div>
            <p v-if="centerError" class="text-xs text-destructive">{{ centerError }}</p>
          </div>
          <Input
            v-if="page?.domains.length"
            v-model="domainFilter"
            placeholder="Search Domain"
            class="max-w-xs"
          />
        </div>

        <div class="min-h-0 flex-1 overflow-auto rounded-lg border bg-card p-4">
          <ListLoading v-if="usesAdminPicker && centersQuery.isPending.value && !centers.length" />
          <ListLoading v-else-if="loading" />
          <p
            v-else-if="!page || !page.dailyAvailable || !page.monthlyAvailable"
            class="py-8 text-center text-sm text-muted-foreground"
          >
            {{ emptyMessage() }}
          </p>
          <div v-else class="grid gap-5">
            <div class="grid gap-2">
              <p class="text-sm font-medium">Local Transformation Head</p>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Approver</TableHead>
                    <TableHead class="w-32">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell>
                      <ApproverSelect
                        :model-value="lthDraft"
                        :center="center"
                        :fallback-name="page.lth.name"
                        :fallback-position-id="page.lth.positionId"
                        size="sm"
                        trigger-class="w-full"
                        @update:model-value="lthDraft = $event"
                      />
                    </TableCell>
                    <TableCell>
                      <StatusBadge :status="statusLabel(page.lth.status)" />
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
            <div class="grid gap-2">
              <p class="text-sm font-medium">Domain Heads</p>
              <p
                v-if="!page.domains.length"
                class="py-6 text-center text-sm text-muted-foreground"
              >
                {{
                  page.sourceMode === 'MYHR_SKPI'
                    ? 'This Center has no GBS Domain in the current SKPI file.'
                    : 'This Center has no GBS Domain in the ACTIVE Monthly Timesheet.'
                }}
              </p>
              <Table v-else>
                <TableHeader>
                  <TableRow>
                    <TableHead>Domain</TableHead>
                    <TableHead>Approver</TableHead>
                    <TableHead class="w-32">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow v-for="row in rows" :key="row.domain">
                    <TableCell class="font-medium">{{ row.domain }}</TableCell>
                    <TableCell>
                      <ApproverSelect
                        v-model:many="drafts[row.domain]"
                        multiple
                        :center="center"
                        :fallbacks="row.assignees"
                        size="sm"
                        trigger-class="w-full"
                      />
                    </TableCell>
                    <TableCell>
                      <StatusBadge :status="statusLabel(row.status)" />
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          </div>
        </div>
      </div>

      <DialogFooter class="mx-0 mt-0 mb-0 shrink-0 rounded-none px-5 py-3">
        <Button
          v-if="!embedded"
          type="button"
          variant="outline"
          :disabled="saveMutation.isPending.value"
          @click="open = false"
        >
          Cancel
        </Button>
        <p v-if="saveError" class="mr-auto text-xs text-destructive">{{ saveError }}</p>
        <Button
          type="button"
          :loading="saveMutation.isPending.value"
          @click="askSave"
        >
          {{ saveMutation.isPending.value ? 'Saving…' : 'Save' }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>

  <ConfirmDialog
    v-model:open="confirmSaveOpen"
    title="Save Center Roles?"
    description="A changed LTH moves in-flight LTH reviews to the new approver. Domain Head changes apply the next time a reviewer chooses the handler. A review already on a Domain Head is not affected. Approved steps stay as they are."
    confirm-label="Save"
    confirm-variant="default"
    :pending="saveMutation.isPending.value"
    @confirm="confirmSave"
  />

  <ConfirmDialog
    v-model:open="confirmSwitchOpen"
    title="Discard unsaved changes?"
    description="Switching Center will discard your unsaved Center Roles edits."
    confirm-label="Discard"
    confirm-variant="destructive"
    @confirm="confirmSwitchCenter"
  />
</template>
