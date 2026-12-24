<script setup lang="ts">
import { GripVertical } from '@lucide/vue'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useDraggable } from 'vue-draggable-plus'
import { toast } from 'vue-sonner'

import ConfirmDialog from '@/components/ConfirmDialog.vue'
import CreatedByText from '@/components/CreatedByText.vue'
import TableTextLink from '@/components/TableTextLink.vue'
import ListLoading from '@/components/ListLoading.vue'
import PageActions from '@/components/PageActions.vue'
import { formatInstantForCenter } from '@/lib/datetime'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { fieldErrors } from '@/lib/fieldErrors'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

import {
  useCreateSupportCategory,
  useDeleteSupportCategory,
  useReorderSupportCategories,
  useUpdateSupportCategory,
} from '../api/mutations'
import { useSupportCategoryAdminQuery } from '../api/queries'
import type { SupportCategoryAdminRow } from '../types'

const pageQuery = useSupportCategoryAdminQuery()
const createMutation = useCreateSupportCategory()
const updateMutation = useUpdateSupportCategory()
const reorderMutation = useReorderSupportCategories()
const deleteMutation = useDeleteSupportCategory()

const adding = ref(false)
const editingId = ref<string | null>(null)
const draftName = ref('')
const nameInvalid = ref(false)
const deleteOpen = ref(false)
const pendingDelete = ref<SupportCategoryAdminRow | null>(null)
const localRows = ref<SupportCategoryAdminRow[]>([])
const orderSnapshot = ref<string[]>([])
const rowsBody = ref<{ $el?: HTMLElement } | HTMLElement | null>(null)
const rowsEl = ref<HTMLElement | null>(null)
const drag = useDraggable(rowsEl, localRows, {
  immediate: false,
  animation: 180,
  handle: '.drag-handle',
  disabled: true,
  ghostClass: 'bg-muted/50',
  onEnd: onDragEnd,
})

const loading = computed(() => pageQuery.isPending.value && !pageQuery.data.value)
const saving = computed(
  () =>
    createMutation.isPending.value ||
    updateMutation.isPending.value ||
    reorderMutation.isPending.value ||
    deleteMutation.isPending.value,
)
const formLocked = computed(() => adding.value || editingId.value != null)
const dragDisabled = computed(() => formLocked.value || saving.value || localRows.value.length < 2)

watch(
  () => pageQuery.data.value?.categories,
  (categories) => {
    localRows.value = (categories ?? []).map((row) => ({ ...row }))
    orderSnapshot.value = localRows.value.map((row) => row.id)
  },
  { immediate: true },
)

function resolveRowsElement() {
  const value = rowsBody.value
  if (!value) return null
  if (value instanceof HTMLElement) return value
  return value.$el instanceof HTMLElement ? value.$el : null
}

async function bindDrag() {
  await nextTick()
  rowsEl.value = resolveRowsElement()
  if (!rowsEl.value || loading.value) {
    drag.destroy()
    return
  }
  drag.start()
  drag.option('disabled', dragDisabled.value)
}

watch(
  [loading, dragDisabled, rowsBody],
  () => {
    void bindDrag()
  },
  { flush: 'post' },
)

onBeforeUnmount(() => {
  drag.destroy()
})

watch(
  () => pageQuery.isError.value,
  (isError) => {
    if (isError) {
      toast.error(
        pageQuery.error.value instanceof Error
          ? pageQuery.error.value.message
          : 'Could not load Support Categories.',
      )
    }
  },
)

function startAdd() {
  if (formLocked.value || saving.value) return
  editingId.value = null
  draftName.value = ''
  nameInvalid.value = false
  adding.value = true
}

function cancelAdd() {
  adding.value = false
  draftName.value = ''
  nameInvalid.value = false
}

function startEdit(row: SupportCategoryAdminRow) {
  if (formLocked.value || saving.value) return
  adding.value = false
  editingId.value = row.id
  draftName.value = row.name
  nameInvalid.value = false
}

function cancelEdit() {
  editingId.value = null
  draftName.value = ''
  nameInvalid.value = false
}

function trimmedName() {
  const name = draftName.value.trim()
  nameInvalid.value = !name
  if (!name) toast.warning('Category name is required.')
  return name
}

async function confirmAdd() {
  const name = trimmedName()
  if (!name || saving.value) return
  try {
    await createMutation.mutateAsync({ name })
    toast.success('Category added.')
    cancelAdd()
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Could not save the Category.')
  }
}

async function confirmEdit() {
  const row = localRows.value.find((item) => item.id === editingId.value)
  const name = trimmedName()
  if (!row || !name || saving.value) return
  if (await saveUpdate(row, { name })) {
    cancelEdit()
  }
}

function requestDelete(row: SupportCategoryAdminRow) {
  if (formLocked.value || saving.value) return
  pendingDelete.value = row
  deleteOpen.value = true
}

async function confirmDelete() {
  const row = pendingDelete.value
  if (!row || deleteMutation.isPending.value) return
  try {
    await deleteMutation.mutateAsync(row.id)
    toast.success('Category deleted.')
    deleteOpen.value = false
    pendingDelete.value = null
    if (editingId.value === row.id) cancelEdit()
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Could not delete the Category.')
  }
}

async function onDragEnd() {
  const ids = localRows.value.map((row) => row.id)
  if (ids.join() === orderSnapshot.value.join()) return
  try {
    await reorderMutation.mutateAsync({ ids })
    toast.success('Category order saved.')
  } catch (error) {
    localRows.value = (pageQuery.data.value?.categories ?? []).map((row) => ({ ...row }))
    toast.error(error instanceof Error ? error.message : 'Could not save the Category order.')
  }
}

async function saveUpdate(
  row: SupportCategoryAdminRow,
  patch: Partial<Pick<SupportCategoryAdminRow, 'name' | 'displayOrder'>>,
) {
  try {
    await updateMutation.mutateAsync({
      id: row.id,
      body: {
        name: patch.name ?? row.name,
        displayOrder: patch.displayOrder ?? row.displayOrder,
      },
    })
    toast.success('Category saved.')
    return true
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Could not save the Category.')
    return false
  }
}
</script>

<template>
  <div class="grid gap-4">
    <PageActions>
      <Button :disabled="formLocked || saving" @click="startAdd">Add category</Button>
    </PageActions>

    <Card>
    <CardHeader>
      <CardDescription>
        Standard Production Support categories used in Workload Registry and Support Repository.
        Drag the handle to reorder. Deleted names stay on existing rows but are hidden from new
        selections.
      </CardDescription>
    </CardHeader>
    <CardContent>
      <ListLoading v-if="loading" />
      <div v-else class="min-w-0 overflow-x-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead class="w-10" />
              <TableHead>Name</TableHead>
              <TableHead class="w-24">Order</TableHead>
              <TableHead>Created by</TableHead>
              <TableHead>Created at</TableHead>
              <TableHead>Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody v-if="adding">
            <TableRow class="bg-muted/30">
              <TableCell colspan="6" class="whitespace-normal">
                <Field class="max-w-md" :data-invalid="nameInvalid || undefined">
                  <FieldLabel>Name</FieldLabel>
                  <Input
                    v-model="draftName"
                    maxlength="120"
                    placeholder="Name"
                    :disabled="saving"
                    :aria-invalid="nameInvalid || undefined"
                    @keydown.enter.prevent="confirmAdd"
                  />
                  <FieldError :errors="fieldErrors(nameInvalid ? 'Category name is required.' : undefined)" />
                </Field>
                <div class="mt-3 flex justify-end gap-3">
                  <TableTextLink :disabled="saving" @click="confirmAdd">
                    {{ saving ? 'Saving…' : 'Confirm' }}
                  </TableTextLink>
                  <TableTextLink :disabled="saving" @click="cancelAdd">Cancel</TableTextLink>
                </div>
              </TableCell>
            </TableRow>
          </TableBody>
          <TableBody ref="rowsBody">
            <TableRow
              v-for="row in localRows"
              :key="row.id"
              :class="editingId === row.id ? 'bg-muted/30' : undefined"
            >
              <TableCell class="w-10">
                <button
                  type="button"
                  class="drag-handle inline-flex size-8 items-center justify-center rounded-md text-muted-foreground"
                  :class="
                    dragDisabled
                      ? 'cursor-not-allowed opacity-40'
                      : 'cursor-grab hover:bg-muted hover:text-foreground active:cursor-grabbing'
                  "
                  :disabled="dragDisabled"
                  aria-label="Drag to reorder"
                  title="Drag to reorder"
                >
                  <GripVertical class="size-4" />
                </button>
              </TableCell>
              <template v-if="editingId === row.id">
                <TableCell colspan="5" class="whitespace-normal">
                  <Field class="max-w-md" :data-invalid="nameInvalid || undefined">
                    <FieldLabel>Name</FieldLabel>
                    <Input
                      v-model="draftName"
                      maxlength="120"
                      placeholder="Name"
                      :disabled="saving"
                      :aria-invalid="nameInvalid || undefined"
                      @keydown.enter.prevent="confirmEdit"
                    />
                    <FieldError :errors="fieldErrors(nameInvalid ? 'Category name is required.' : undefined)" />
                  </Field>
                  <div class="mt-3 flex justify-end gap-3">
                    <TableTextLink :disabled="saving" @click="confirmEdit">
                      {{ saving ? 'Saving…' : 'Confirm' }}
                    </TableTextLink>
                    <TableTextLink :disabled="saving" @click="cancelEdit">Cancel</TableTextLink>
                  </div>
                </TableCell>
              </template>
              <template v-else>
                <TableCell class="max-w-sm font-medium">
                  <span class="block truncate" :title="row.name">{{ row.name }}</span>
                </TableCell>
                <TableCell>{{ row.displayOrder }}</TableCell>
                <TableCell>
                  <CreatedByText :actor="row.createdBy" />
                </TableCell>
                <TableCell>{{ formatInstantForCenter(row.createdAt) }}</TableCell>
                <TableCell>
                  <span class="inline-flex flex-wrap gap-3">
                    <TableTextLink :disabled="saving || formLocked" @click="startEdit(row)">
                      Edit
                    </TableTextLink>
                    <TableTextLink
                      destructive
                      :disabled="saving || formLocked"
                      @click="requestDelete(row)"
                    >
                      Delete
                    </TableTextLink>
                  </span>
                </TableCell>
              </template>
            </TableRow>
          </TableBody>
          <TableBody v-if="!localRows.length && !adding">
            <TableRow>
              <TableCell
                colspan="6"
                class="h-20 text-center text-sm text-muted-foreground italic"
              >
                No Support Categories yet — click "Add category" to begin.
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </CardContent>
  </Card>

  <ConfirmDialog
    v-model:open="deleteOpen"
    title="Delete this category?"
    description="It will be removed from the catalog. Existing Workload Registry rows keep the name."
    confirm-label="Delete"
    :rows="
      pendingDelete
        ? [{ label: 'Category', value: pendingDelete.name, strong: true }]
        : []
    "
    :pending="deleteMutation.isPending.value"
    @confirm="confirmDelete"
  />
  </div>
</template>
