<script setup lang="ts">
import { reactive } from 'vue'

import QueryPanel from '@/components/QueryPanel.vue'
import { DatePicker } from '@/components/ui/date-picker'
import { Input } from '@/components/ui/input'
import { Field, FieldLabel } from '@/components/ui/field'
import { MonthPicker } from '@/components/ui/month-picker'
import { NativeSelect } from '@/components/ui/native-select'

import type { ExerciseReviewerOption } from '../types'
import {
  CURRENT_STEP_FILTERS,
  IN_PROGRESS_TAB,
  VALIDATED_TAB,
  type CurrentStepFilter,
} from '../workflowLabels'
import {
  emptyExerciseListFilters,
  type ExerciseListFilterValues,
} from './exerciseListFilters'
import ReviewerPicker from './ReviewerPicker.vue'

type TabKey = typeof IN_PROGRESS_TAB | typeof VALIDATED_TAB

defineProps<{
  activeTab: TabKey
  toolkitOptions: string[]
  centerOptions: string[]
  domainOptions: string[]
  pl3Options: string[]
  carrierOptions: string[]
  siteOptions: string[]
  customerCountryOptions: string[]
  reviewers: ExerciseReviewerOption[]
}>()

const emit = defineEmits<{
  search: [value: ExerciseListFilterValues]
  clear: []
}>()

const draft = reactive(emptyExerciseListFilters())
const fieldClass = 'w-[220px]'

function onSearch() {
  emit('search', { ...draft })
}

function onClear() {
  Object.assign(draft, emptyExerciseListFilters())
  emit('clear')
}
</script>

<template>
  <QueryPanel title="Filters" @search="onSearch" @clear="onClear">
    <Field class="w-auto">
        <FieldLabel>Exercise No</FieldLabel>
      <Input
        v-model="draft.exerciseCode"
        :class="fieldClass"
        placeholder="Search exercise no"
      />
    </Field>
    <Field class="w-auto">
        <FieldLabel>Toolkit</FieldLabel>
      <NativeSelect
        placeholder="All"
        :class="fieldClass"
        :model-value="draft.toolkit"
        @update:model-value="draft.toolkit = String($event ?? '')"
      >
        <option v-for="option in toolkitOptions" :key="option" :value="option">
          {{ option }}
        </option>
      </NativeSelect>
    </Field>
    <Field class="w-auto">
        <FieldLabel>Sizing Month</FieldLabel>
      <MonthPicker
        v-model="draft.sizingMonth"
        aria-label="Sizing month"
        placeholder="All months"
        :class="fieldClass"
      />
    </Field>
    <template v-if="activeTab === IN_PROGRESS_TAB">
      <Field class="w-auto">
        <FieldLabel>Submitted From</FieldLabel>
        <DatePicker
          v-model="draft.submittedFrom"
          aria-label="Submitted date from"
          placeholder="From"
          :class="fieldClass"
        />
      </Field>
      <Field class="w-auto">
        <FieldLabel>Submitted To</FieldLabel>
        <DatePicker
          v-model="draft.submittedTo"
          aria-label="Submitted date to"
          placeholder="To"
          :class="fieldClass"
        />
      </Field>
    </template>
    <template v-else>
      <Field class="w-auto">
        <FieldLabel>Validated From</FieldLabel>
        <DatePicker
          v-model="draft.archivedFrom"
          aria-label="Validated date from"
          placeholder="From"
          :class="fieldClass"
        />
      </Field>
      <Field class="w-auto">
        <FieldLabel>Validated To</FieldLabel>
        <DatePicker
          v-model="draft.archivedTo"
          aria-label="Validated date to"
          placeholder="To"
          :class="fieldClass"
        />
      </Field>
    </template>
    <Field class="w-auto">
        <FieldLabel>GBS Center</FieldLabel>
      <NativeSelect
        placeholder="All"
        :class="fieldClass"
        :model-value="draft.center"
        @update:model-value="draft.center = String($event ?? '')"
      >
        <option v-for="option in centerOptions" :key="option" :value="option">
          {{ option }}
        </option>
      </NativeSelect>
    </Field>
    <Field class="w-auto">
        <FieldLabel>Domain</FieldLabel>
      <NativeSelect
        placeholder="All"
        :class="fieldClass"
        :model-value="draft.domain"
        @update:model-value="draft.domain = String($event ?? '')"
      >
        <option v-for="option in domainOptions" :key="option" :value="option">
          {{ option }}
        </option>
      </NativeSelect>
    </Field>
    <Field class="w-auto">
        <FieldLabel>PL3</FieldLabel>
      <NativeSelect
        placeholder="All"
        :class="fieldClass"
        :model-value="draft.pl3"
        @update:model-value="draft.pl3 = String($event ?? '')"
      >
        <option v-for="option in pl3Options" :key="option" :value="option">
          {{ option }}
        </option>
      </NativeSelect>
    </Field>
    <Field class="w-auto">
        <FieldLabel>Carrier</FieldLabel>
      <NativeSelect
        placeholder="All"
        :class="fieldClass"
        :model-value="draft.carrier"
        @update:model-value="draft.carrier = String($event ?? '')"
      >
        <option v-for="option in carrierOptions" :key="option" :value="option">
          {{ option }}
        </option>
      </NativeSelect>
    </Field>
    <Field class="w-auto">
        <FieldLabel>GBS Site</FieldLabel>
      <NativeSelect
        placeholder="All"
        :class="fieldClass"
        :model-value="draft.site"
        @update:model-value="draft.site = String($event ?? '')"
      >
        <option v-for="option in siteOptions" :key="option" :value="option">
          {{ option }}
        </option>
      </NativeSelect>
    </Field>
    <Field class="w-auto">
        <FieldLabel>Customer Country</FieldLabel>
      <NativeSelect
        placeholder="All"
        :class="fieldClass"
        :model-value="draft.customerCountry"
        @update:model-value="draft.customerCountry = String($event ?? '')"
      >
        <option v-for="option in customerCountryOptions" :key="option" :value="option">
          {{ option }}
        </option>
      </NativeSelect>
    </Field>
    <template v-if="activeTab === IN_PROGRESS_TAB">
      <Field class="w-auto">
        <FieldLabel>Current Step</FieldLabel>
        <NativeSelect
          placeholder="All"
          :class="fieldClass"
          :model-value="draft.reviewStage"
          @update:model-value="draft.reviewStage = String($event ?? '') as CurrentStepFilter"
        >
          <option v-for="option in CURRENT_STEP_FILTERS" :key="option" :value="option">
            {{ option }}
          </option>
        </NativeSelect>
      </Field>
      <Field class="w-auto">
        <FieldLabel>Current Reviewer</FieldLabel>
        <ReviewerPicker v-model="draft.reviewer" :reviewers="reviewers" />
      </Field>
    </template>
  </QueryPanel>
</template>
