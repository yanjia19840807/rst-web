export const TOOLKIT_ORIGIN = 'toolkit'

function queryValue(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (Array.isArray(value) && typeof value[0] === 'string') return value[0].trim()
  return ''
}

export function toolkitOriginId(query?: Record<string, unknown> | null): string | null {
  if (queryValue(query?.from) !== TOOLKIT_ORIGIN) return null
  return queryValue(query?.toolkitId) || null
}

export function toolkitExerciseQuery(toolkitId: string) {
  return { from: TOOLKIT_ORIGIN, toolkitId }
}

export function preserveExerciseOriginQuery(query?: Record<string, unknown> | null) {
  const toolkitId = toolkitOriginId(query)
  return toolkitId ? toolkitExerciseQuery(toolkitId) : undefined
}

export function toolkitDetailLocation(toolkitId: string) {
  return {
    name: 'supervisor-toolkit-detail' as const,
    params: { id: toolkitId },
  }
}

export function exerciseLocationFromToolkit(
  exerciseId: string,
  toolkitId: string,
  workflowStatus?: string | null,
) {
  const query = toolkitExerciseQuery(toolkitId)
  if (workflowStatus && workflowStatus !== 'IN_PROGRESS') {
    return {
      name: 'supervisor-submission' as const,
      params: { id: exerciseId },
      query,
    }
  }
  return {
    name: 'supervisor-exercise-detail' as const,
    params: { id: exerciseId },
    query,
  }
}

export function submissionLocationFromToolkit(exerciseId: string, toolkitId: string) {
  return {
    name: 'supervisor-submission' as const,
    params: { id: exerciseId },
    query: toolkitExerciseQuery(toolkitId),
  }
}
