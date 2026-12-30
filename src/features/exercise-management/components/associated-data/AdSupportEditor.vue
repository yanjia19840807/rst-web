<script setup lang="ts">
import { Info } from '@lucide/vue'
import { toTypedSchema } from '@vee-validate/zod'
import { computed, ref } from 'vue'
import { useForm } from 'vee-validate'
import { toast } from 'vue-sonner'

import ConfirmDialog from '@/components/ConfirmDialog.vue'
import { Alert, AlertDescription } from '@/components/ui/alert'
import TableTextLink from '@/components/TableTextLink.vue'
import ReadOnlyField from '@/components/ReadOnlyField.vue'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { NumberFieldControl } from '@/components/ui/number-field'
import { fieldErrors } from '@/lib/fieldErrors'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useSupportCategoryQuery } from '@/features/support-category/api/queries'
import { categoriesForSelect } from '@/features/support-category/options'

import { exerciseApi } from '../../api'
import { useExerciseAssociatedDataMutations } from '../../api/mutations'
import { useBeforeAssociatedDataWrite } from '../../composables/useAssociatedDataSaveGuard'
import { formErrorText } from '../../formErrorText'
import { triggerDownload } from '../../downloadBlob'
import {
  emptySupportItemForm,
  supportItemFormSchema,
  supportItemToForm,
  toSupportItemRequest,
  type SupportItemFormValues,
} from '../../schemas/supportItem'
import type { SupportItem, TeamSetup } from '../../types'
import { FieldUnit, withUnit } from '../../fieldUnits'
import AdMetric from './AdMetric.vue'
import { AD_METRIC_HINTS } from './adMetricHints'
import { formatNumber } from './adTypes'
import {
  SUPPORT_FREQUENCIES,
  annualMultiplier,
  fteAnnualHours,
  hoursPerYear,
  sumSupportFte,
  supportFte,
} from './supportOptions'

const props = defineProps<{
  exerciseId: string
  items: SupportItem[]
  teamSetup?: TeamSetup | null
  readOnly?: boolean
}>()

const emit = defineEmits<{
  'update:items': [value: SupportItem[]]
}>()


const { createSupport, updateSupport, deleteSupport, importSupport } =
  useExerciseAssociatedDataMutations()
const beforeAssociatedDataWrite = useBeforeAssociatedDataWrite()
const categoryQuery = useSupportCategoryQuery()
const adding = ref(false)
const editingId = ref<string | null>(null)
const busy = ref(false)
const deleteTarget = ref<SupportItem | null>(null)
const deleteOpen = ref(false)
const exportOpen = ref(false)
const templateOpen = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)
type ExcelAction = 'template' | 'export' | 'import'
const excelAction = ref<ExcelAction | null>(null)
const { defineField, errors, resetForm, validate, values } = useForm<SupportItemFormValues>({
  validationSchema: toTypedSchema(supportItemFormSchema),
  initialValues: emptySupportItemForm(),
  validateOnMount: false,
})
const [categoryId] = defineField('categoryId')
const [categoryName] = defineField('categoryName')
const [activity] = defineField('activity')
const [frequencyCode] = defineField('frequencyCode')
const [volume] = defineField('volume')
const [unitOfMeasure] = defineField('unitOfMeasure')
const [workloadPerUnitMinutes] = defineField('workloadPerUnitMinutes')
const [comments] = defineField('comments')

const catalog = computed(() => categoryQuery.data.value?.categories ?? [])
const currentCategory = computed(() =>
  values.categoryId ? { id: values.categoryId, name: values.categoryName } : null,
)
const categoryChoices = computed(() => categoriesForSelect(catalog.value, currentCategory.value))

const totalFte = computed(() => sumSupportFte(props.items))

const totalAnnualHours = computed(() => {
  if (!props.items.length) return null
  return props.items.reduce((sum, item) => sum + (Number(item.workloadPerYearHours) || 0), 0)
})

const draftMultiplier = computed(() =>
  annualMultiplier(values.frequencyCode, props.teamSetup?.workingDaysPerYear),
)

const draftHoursPerYear = computed(() =>
  hoursPerYear(
    values.volume == null ? null : Number(values.volume),
    values.workloadPerUnitMinutes == null ? null : Number(values.workloadPerUnitMinutes),
    draftMultiplier.value,
  ),
)

const draftFte = computed(() =>
  supportFte(
    draftHoursPerYear.value,
    fteAnnualHours({
      workingHoursPerDay: props.teamSetup?.workingHoursPerDay,
      availabilityRatio: props.teamSetup?.availabilityRatio,
      workingDaysPerYear: props.teamSetup?.workingDaysPerYear,
      capacityRatio: props.teamSetup?.capacityRatio,
    }),
  ),
)

const formLocked = computed(() => adding.value || editingId.value != null)

function resetDraft() {
  resetForm({
    values: emptySupportItemForm(
      categoryChoices.value[0]?.id ?? '',
      categoryChoices.value[0]?.name ?? '',
    ),
  })
}

function fillDraft(item: SupportItem) {
  resetForm({ values: supportItemToForm(item) })
}

function onCategoryChange() {
  const match = categoryChoices.value.find((item) => item.id === categoryId.value)
  categoryName.value = match?.name ?? ''
}

async function buildRequest() {
  const result = await validate()
  if (!result.valid) {
    const message = formErrorText(result.errors)
    if (message) toast.warning(message)
    return null
  }
  return toSupportItemRequest(values)
}

function startAdd() {
  if (formLocked.value) return
  resetDraft()
  adding.value = true
}

function cancelAdd() {
  adding.value = false
}

async function confirmAdd() {
  const body = await buildRequest()
  if (!body) return
  if (!(await beforeAssociatedDataWrite('SUPPORT', 'Saving Production Support'))) return
  busy.value = true
  try {
    const created = await createSupport.mutateAsync({ exerciseId: props.exerciseId, body })
    emit('update:items', [...props.items, created])
    adding.value = false
    toast.success('Workload added.')
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Could not add workload.')
  } finally {
    busy.value = false
  }
}

function startEdit(item: SupportItem) {
  if (formLocked.value) return
  fillDraft(item)
  editingId.value = item.id
}

function cancelEdit() {
  editingId.value = null
}

async function confirmEdit() {
  if (!editingId.value) return
  const body = await buildRequest()
  if (!body) return
  if (!(await beforeAssociatedDataWrite('SUPPORT', 'Saving Production Support'))) return
  const itemId = editingId.value
  busy.value = true
  try {
    const updated = await updateSupport.mutateAsync({
      exerciseId: props.exerciseId,
      itemId,
      body,
    })
    emit(
      'update:items',
      props.items.map((item) => (item.id === itemId ? updated : item)),
    )
    editingId.value = null
    toast.success('Workload updated.')
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Could not update workload.')
  } finally {
    busy.value = false
  }
}

function requestDelete(item: SupportItem) {
  if (formLocked.value) return
  deleteTarget.value = item
  deleteOpen.value = true
}

async function confirmDelete() {
  const item = deleteTarget.value
  if (!item) return
  deleteOpen.value = false
  if (!(await beforeAssociatedDataWrite('SUPPORT', 'Deleting Production Support'))) return
  busy.value = true
  try {
    await deleteSupport.mutateAsync({ exerciseId: props.exerciseId, itemId: item.id })
    emit(
      'update:items',
      props.items.filter((row) => row.id !== item.id),
    )
    deleteOpen.value = false
    deleteTarget.value = null
    toast.success('Workload deleted.')
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Delete failed.')
  } finally {
    busy.value = false
  }
}

function frequencyLabel(code: string) {
  return SUPPORT_FREQUENCIES.find((item) => item.value === code)?.label ?? code
}

const excelBusy = computed(() => excelAction.value != null)

async function withExcel<T>(action: ExcelAction, work: () => Promise<T>) {
  excelAction.value = action
  try {
    return await work()
  } finally {
    excelAction.value = null
  }
}

async function downloadTemplate() {
  try {
    await withExcel('template', async () => {
      const result = await exerciseApi.exportSupportTemplate(props.exerciseId)
      triggerDownload(result.blob, result.filename)
      templateOpen.value = false
    })
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Download failed.')
  }
}

async function downloadCurrent() {
  try {
    await withExcel('export', async () => {
      const result = await exerciseApi.exportSupport(props.exerciseId)
      triggerDownload(result.blob, result.filename)
      exportOpen.value = false
    })
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Export failed.')
  }
}

function triggerImport() {
  if (busy.value || excelBusy.value || formLocked.value) return
  fileInput.value?.click()
}

async function onImportFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || props.readOnly) return
  if (!(await beforeAssociatedDataWrite('SUPPORT', 'Importing Production Support'))) return
  try {
    await withExcel('import', async () => {
      const saved = await importSupport.mutateAsync({
        exerciseId: props.exerciseId,
        file,
      })
      emit('update:items', saved)
      adding.value = false
      editingId.value = null
      toast.success('Excel imported. Existing rows were updated or added.')
    })
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Import failed.')
  }
}
</script>

<template>
  <div class="space-y-4">
    <Alert variant="info">
      <Info />
      <AlertDescription>
        Each workload row converts to annual hours and FTE. The total FTE feeds Team Setup
        capacity.
      </AlertDescription>
    </Alert>

    <div class="grid gap-3 sm:grid-cols-2">
      <AdMetric
        :label="withUnit('Total support', FieldUnit.fte)"
        :value="totalFte != null ? formatNumber(totalFte, 2) : '—'"
        :hint="AD_METRIC_HINTS.productionSupportFte"
      />
      <AdMetric
        :label="withUnit('Annual support hours', FieldUnit.hours)"
        :value="totalAnnualHours != null ? formatNumber(totalAnnualHours, 2) : '—'"
        :hint="AD_METRIC_HINTS.annualSupportHours"
      />
    </div>

    <section class="rounded-lg border bg-card p-4">
      <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 class="text-sm font-bold">Workload Registry</h3>
        <div v-if="!readOnly" class="flex flex-wrap gap-2">
          <Button variant="ghost" :disabled="formLocked || excelBusy" @click="startAdd">
            Add Workload
          </Button>
          <Button
            variant="ghost"
            :disabled="busy || excelBusy"
            :loading="excelAction === 'template'"
            @click="templateOpen = true"
          >
            {{ excelAction === 'template' ? 'Downloading…' : 'Download Excel Template' }}
          </Button>
          <Button
            variant="ghost"
            :disabled="busy || excelBusy"
            :loading="excelAction === 'export'"
            @click="exportOpen = true"
          >
            {{ excelAction === 'export' ? 'Exporting…' : 'Export Current' }}
          </Button>
          <Button
            :disabled="busy || excelBusy || formLocked"
            :loading="excelAction === 'import'"
            @click="triggerImport"
          >
            {{ excelAction === 'import' ? 'Importing…' : 'Import Excel' }}
          </Button>
          <input
            ref="fileInput"
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            class="hidden"
            @change="onImportFile"
          />
        </div>
      </div>

      <div class="min-w-0 overflow-x-auto rounded-md border">
        <Table class="w-max min-w-full table-fixed">
          <TableHeader>
            <TableRow>
              <TableHead class="min-w-max">Category</TableHead>
              <TableHead class="min-w-max">Activity</TableHead>
              <TableHead class="min-w-max">Frequency</TableHead>
              <TableHead class="min-w-max text-right">Volume</TableHead>
              <TableHead class="min-w-max">UOM</TableHead>
              <TableHead class="min-w-max text-right">Mins / unit</TableHead>
              <TableHead class="min-w-max text-right">Hours / year</TableHead>
              <TableHead class="min-w-max text-right">FTE</TableHead>
              <TableHead class="min-w-max">Comments</TableHead>
              <TableHead v-if="!readOnly" class="min-w-max text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-if="adding" class="bg-muted/30">
              <TableCell :colspan="readOnly ? 9 : 10" class="align-top whitespace-normal">
                <FieldGroup class="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Field :data-invalid="Boolean(errors.categoryId) || undefined">
                    <FieldLabel>Category</FieldLabel>
                    <NativeSelect
                      v-model="categoryId"
                      size="sm"
                      class="w-full min-w-0"
                      :aria-invalid="Boolean(errors.categoryId) || undefined"
                      @change="onCategoryChange"
                    >
                      <option value="">Select category</option>
                      <option
                        v-for="category in categoryChoices"
                        :key="category.id"
                        :value="category.id"
                      >
                        {{ category.name }}
                      </option>
                    </NativeSelect>
                    <FieldError :errors="fieldErrors(errors.categoryId)" />
                  </Field>
                  <Field :data-invalid="Boolean(errors.activity) || undefined">
                    <FieldLabel>Activity</FieldLabel>
                    <Input
                      v-model="activity"
                      size="sm"
                      placeholder="Activity"
                      :aria-invalid="Boolean(errors.activity) || undefined"
                    />
                    <FieldError :errors="fieldErrors(errors.activity)" />
                  </Field>
                  <Field :data-invalid="Boolean(errors.frequencyCode) || undefined">
                    <FieldLabel>Frequency</FieldLabel>
                    <NativeSelect
                      v-model="frequencyCode"
                      size="sm"
                      class="w-full min-w-0"
                      :aria-invalid="Boolean(errors.frequencyCode) || undefined"
                    >
                      <option
                        v-for="frequency in SUPPORT_FREQUENCIES"
                        :key="frequency.value"
                        :value="frequency.value"
                      >
                        {{ frequency.label }}
                      </option>
                    </NativeSelect>
                    <FieldError :errors="fieldErrors(errors.frequencyCode)" />
                  </Field>
                  <Field :data-invalid="Boolean(errors.volume) || undefined">
                    <FieldLabel>Volume</FieldLabel>
                    <NumberFieldControl
                      v-model="volume"
                      size="sm"
                      class="w-full text-right tabular-nums"
                      :min="0"
                      :invalid="Boolean(errors.volume)"
                    />
                    <FieldError :errors="fieldErrors(errors.volume)" />
                  </Field>
                  <Field :data-invalid="Boolean(errors.unitOfMeasure) || undefined">
                    <FieldLabel>UOM</FieldLabel>
                    <Input
                      v-model="unitOfMeasure"
                      size="sm"
                      placeholder="UOM"
                      maxlength="40"
                      :aria-invalid="Boolean(errors.unitOfMeasure) || undefined"
                    />
                    <FieldError :errors="fieldErrors(errors.unitOfMeasure)" />
                  </Field>
                  <Field :data-invalid="Boolean(errors.workloadPerUnitMinutes) || undefined">
                    <FieldLabel>Mins / unit</FieldLabel>
                    <NumberFieldControl
                      v-model="workloadPerUnitMinutes"
                      size="sm"
                      class="w-full text-right tabular-nums"
                      :min="0"
                      :invalid="Boolean(errors.workloadPerUnitMinutes)"
                    />
                    <FieldError :errors="fieldErrors(errors.workloadPerUnitMinutes)" />
                  </Field>
                  <Field>
                    <FieldLabel>Hours / year</FieldLabel>
                    <ReadOnlyField
                      class="h-8 min-h-8 justify-end rounded-md border px-2.5 text-right font-medium tabular-nums"
                      :value="draftHoursPerYear != null ? formatNumber(draftHoursPerYear, 2) : '—'"
                    />
                  </Field>
                  <Field>
                    <FieldLabel>FTE</FieldLabel>
                    <ReadOnlyField
                      class="h-8 min-h-8 justify-end rounded-md border px-2.5 text-right font-medium tabular-nums"
                      :value="draftFte != null ? formatNumber(draftFte, 2) : '—'"
                    />
                  </Field>
                  <Field class="sm:col-span-2 lg:col-span-4" :data-invalid="Boolean(errors.comments) || undefined">
                    <FieldLabel>Comments</FieldLabel>
                    <Input
                      v-model="comments"
                      size="sm"
                      placeholder="Comments"
                      :aria-invalid="Boolean(errors.comments) || undefined"
                    />
                    <FieldError :errors="fieldErrors(errors.comments)" />
                  </Field>
                </FieldGroup>
                <div class="mt-3 flex justify-end gap-3">
                  <TableTextLink :disabled="busy" @click="confirmAdd">Confirm</TableTextLink>
                  <TableTextLink :disabled="busy" @click="cancelAdd">Cancel</TableTextLink>
                </div>
              </TableCell>
            </TableRow>

            <TableRow
              v-for="item in items"
              :key="item.id"
              :class="editingId === item.id ? 'bg-muted/30' : undefined"
            >
              <template v-if="editingId === item.id">
                <TableCell :colspan="readOnly ? 9 : 10" class="align-top whitespace-normal">
                  <FieldGroup class="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <Field :data-invalid="Boolean(errors.categoryId) || undefined">
                      <FieldLabel>Category</FieldLabel>
                      <NativeSelect
                        v-model="categoryId"
                        size="sm"
                        class="w-full min-w-0"
                        :aria-invalid="Boolean(errors.categoryId) || undefined"
                        @change="onCategoryChange"
                      >
                        <option value="">Select category</option>
                        <option
                          v-for="category in categoryChoices"
                          :key="category.id"
                          :value="category.id"
                        >
                          {{ category.name }}
                        </option>
                      </NativeSelect>
                      <FieldError :errors="fieldErrors(errors.categoryId)" />
                    </Field>
                    <Field :data-invalid="Boolean(errors.activity) || undefined">
                      <FieldLabel>Activity</FieldLabel>
                      <Input
                        v-model="activity"
                        size="sm"
                        placeholder="Activity"
                        :aria-invalid="Boolean(errors.activity) || undefined"
                      />
                      <FieldError :errors="fieldErrors(errors.activity)" />
                    </Field>
                    <Field :data-invalid="Boolean(errors.frequencyCode) || undefined">
                      <FieldLabel>Frequency</FieldLabel>
                      <NativeSelect
                        v-model="frequencyCode"
                        size="sm"
                        class="w-full min-w-0"
                        :aria-invalid="Boolean(errors.frequencyCode) || undefined"
                      >
                        <option
                          v-for="frequency in SUPPORT_FREQUENCIES"
                          :key="frequency.value"
                          :value="frequency.value"
                        >
                          {{ frequency.label }}
                        </option>
                      </NativeSelect>
                      <FieldError :errors="fieldErrors(errors.frequencyCode)" />
                    </Field>
                    <Field :data-invalid="Boolean(errors.volume) || undefined">
                      <FieldLabel>Volume</FieldLabel>
                      <NumberFieldControl
                        v-model="volume"
                        size="sm"
                        class="w-full text-right tabular-nums"
                        :min="0"
                        :invalid="Boolean(errors.volume)"
                      />
                      <FieldError :errors="fieldErrors(errors.volume)" />
                    </Field>
                    <Field :data-invalid="Boolean(errors.unitOfMeasure) || undefined">
                      <FieldLabel>UOM</FieldLabel>
                      <Input
                        v-model="unitOfMeasure"
                        size="sm"
                        placeholder="UOM"
                        maxlength="40"
                        :aria-invalid="Boolean(errors.unitOfMeasure) || undefined"
                      />
                      <FieldError :errors="fieldErrors(errors.unitOfMeasure)" />
                    </Field>
                    <Field :data-invalid="Boolean(errors.workloadPerUnitMinutes) || undefined">
                      <FieldLabel>Mins / unit</FieldLabel>
                      <NumberFieldControl
                        v-model="workloadPerUnitMinutes"
                        size="sm"
                        class="w-full text-right tabular-nums"
                        :min="0"
                        :invalid="Boolean(errors.workloadPerUnitMinutes)"
                      />
                      <FieldError :errors="fieldErrors(errors.workloadPerUnitMinutes)" />
                    </Field>
                    <Field>
                      <FieldLabel>Hours / year</FieldLabel>
                      <ReadOnlyField
                        class="h-8 min-h-8 justify-end rounded-md border px-2.5 text-right font-medium tabular-nums"
                        :value="draftHoursPerYear != null ? formatNumber(draftHoursPerYear, 2) : '—'"
                      />
                    </Field>
                    <Field>
                      <FieldLabel>FTE</FieldLabel>
                      <ReadOnlyField
                        class="h-8 min-h-8 justify-end rounded-md border px-2.5 text-right font-medium tabular-nums"
                        :value="draftFte != null ? formatNumber(draftFte, 2) : '—'"
                      />
                    </Field>
                    <Field class="sm:col-span-2 lg:col-span-4" :data-invalid="Boolean(errors.comments) || undefined">
                      <FieldLabel>Comments</FieldLabel>
                      <Input
                        v-model="comments"
                        size="sm"
                        placeholder="Comments"
                        :aria-invalid="Boolean(errors.comments) || undefined"
                      />
                      <FieldError :errors="fieldErrors(errors.comments)" />
                    </Field>
                  </FieldGroup>
                  <div class="mt-3 flex justify-end gap-3">
                    <TableTextLink :disabled="busy" @click="confirmEdit">Confirm</TableTextLink>
                    <TableTextLink :disabled="busy" @click="cancelEdit">Cancel</TableTextLink>
                  </div>
                </TableCell>
              </template>
              <template v-else>
                <TableCell class="max-w-0 overflow-hidden">
                  <span class="block truncate" :title="item.category">{{ item.category }}</span>
                </TableCell>
                <TableCell class="max-w-0 overflow-hidden">
                  <span class="block truncate" :title="item.activity">{{ item.activity }}</span>
                </TableCell>
                <TableCell class="max-w-0 overflow-hidden">
                  <span class="block truncate" :title="frequencyLabel(item.frequencyCode)">
                    {{ frequencyLabel(item.frequencyCode) }}
                  </span>
                </TableCell>
                <TableCell class="text-right">
                  {{ formatNumber(item.volume, 2) }}
                </TableCell>
                <TableCell class="max-w-0 overflow-hidden">
                  <span class="block truncate" :title="item.unitOfMeasure">
                    {{ item.unitOfMeasure }}
                  </span>
                </TableCell>
                <TableCell class="text-right">
                  {{ formatNumber(item.workloadPerUnitMinutes, 2) }}
                </TableCell>
                <TableCell class="text-right font-medium">
                  {{
                    item.workloadPerYearHours != null
                      ? formatNumber(item.workloadPerYearHours, 2)
                      : '—'
                  }}
                </TableCell>
                <TableCell class="text-right font-medium">
                  {{ item.supportFte != null ? formatNumber(item.supportFte, 2) : '—' }}
                </TableCell>
                <TableCell class="max-w-0 overflow-hidden">
                  <span class="block truncate" :title="item.comments || undefined">
                    {{ item.comments || '—' }}
                  </span>
                </TableCell>
                <TableCell v-if="!readOnly" class="text-right">
                  <span class="inline-flex justify-end gap-2">
                    <TableTextLink :disabled="busy || formLocked" @click="startEdit(item)">
                      Edit
                    </TableTextLink>
                    <TableTextLink
                      destructive
                      :disabled="busy || formLocked"
                      @click="requestDelete(item)"
                    >
                      Delete
                    </TableTextLink>
                  </span>
                </TableCell>
              </template>
            </TableRow>

            <TableRow v-if="!items.length && !adding">
              <TableCell
                :colspan="readOnly ? 9 : 10"
                class="h-20 text-center text-sm text-muted-foreground italic"
              >
                No support rows{{ readOnly ? '.' : ' — click "Add Workload" to begin.' }}
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </section>

    <ConfirmDialog
      v-model:open="templateOpen"
      title="Download Excel Template"
      description="Download a blank production support Excel template?"
      confirm-label="Download"
      confirm-variant="default"
      :pending="excelAction === 'template'"
      @confirm="downloadTemplate"
    />

    <ConfirmDialog
      v-model:open="exportOpen"
      title="Export Production Support"
      description="Download the current workload registry as an Excel file?"
      confirm-label="Export"
      confirm-variant="default"
      :pending="excelAction === 'export'"
      @confirm="downloadCurrent"
    />

    <ConfirmDialog
      v-model:open="deleteOpen"
      title="Delete Workload"
      description="This workload will be removed from Production Support. This cannot be undone."
      :rows="
        deleteTarget
          ? [
              { label: 'Category', value: deleteTarget.category },
              { label: 'Activity', value: deleteTarget.activity, strong: true },
            ]
          : []
      "
      confirm-label="Delete"
      :pending="busy"
      @confirm="confirmDelete"
    />
  </div>
</template>
