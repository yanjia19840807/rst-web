<script setup lang="ts">
import { useRouter } from 'vue-router'

import StatusBadge from '@/components/StatusBadge.vue'
import TableTextLink from '@/components/TableTextLink.vue'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatInstantForCenter, formatMonth } from '@/lib/datetime'

import { exerciseLocationFromToolkit } from '@/features/exercise-management/exerciseOrigin'

import type { ToolkitExerciseRef } from '../types'

const props = defineProps<{
  toolkitId: string
  exercises: ToolkitExerciseRef[]
  center?: string | null
}>()

const router = useRouter()

function openExercise(exercise: ToolkitExerciseRef) {
  void router.push(
    exerciseLocationFromToolkit(exercise.id, props.toolkitId, exercise.workflowStatus),
  )
}

function statusLabel(exercise: ToolkitExerciseRef) {
  if (exercise.workflowStatus === 'APPROVED') return 'Validated'
  if (exercise.workflowStatus === 'UNDER_REVIEW') return 'Under Review'
  return 'In Progress'
}
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle class="text-base">Related Exercises</CardTitle>
      <p class="mt-1 text-xs text-muted-foreground">
        Exercises created from this Toolkit. Open one to continue sizing or review the validated
        result.
      </p>
    </CardHeader>
    <CardContent>
      <div class="min-w-0 overflow-x-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Exercise No</TableHead>
              <TableHead>Sizing Month</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Created at</TableHead>
              <TableHead>Validated at</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="exercise in exercises" :key="exercise.id">
              <TableCell>
                <TableTextLink :title="`Open ${exercise.exerciseCode}`" @click="openExercise(exercise)">
                  {{ exercise.exerciseCode }}
                </TableTextLink>
              </TableCell>
              <TableCell>{{ formatMonth(exercise.sizingMonth) }}</TableCell>
              <TableCell>
                <StatusBadge :status="statusLabel(exercise)" />
              </TableCell>
              <TableCell>{{ formatInstantForCenter(exercise.createdAt, center) }}</TableCell>
              <TableCell>{{ formatInstantForCenter(exercise.validatedAt, center) }}</TableCell>
            </TableRow>
            <TableRow v-if="!exercises.length">
              <TableCell colspan="5" class="h-20 text-center text-muted-foreground italic">
                No Exercise has been created from this Toolkit yet.
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </CardContent>
  </Card>
</template>
