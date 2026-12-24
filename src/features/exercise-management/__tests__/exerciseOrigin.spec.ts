import { describe, expect, it } from 'vitest'

import {
  exerciseLocationFromToolkit,
  preserveExerciseOriginQuery,
  toolkitDetailLocation,
  toolkitOriginId,
} from '../exerciseOrigin'

describe('toolkitOriginId', () => {
  it('reads a Toolkit origin from the exercise query', () => {
    expect(toolkitOriginId({ from: 'toolkit', toolkitId: 'tk-1' })).toBe('tk-1')
  })

  it('ignores other entry points', () => {
    expect(toolkitOriginId({ tab: 'IN_PROGRESS' })).toBeNull()
    expect(toolkitOriginId({ from: 'toolkit' })).toBeNull()
  })
})

describe('exercise origin locations', () => {
  it('opens an exercise from Toolkit detail and returns there', () => {
    expect(exerciseLocationFromToolkit('ex-1', 'tk-1')).toEqual({
      name: 'supervisor-exercise-detail',
      params: { id: 'ex-1' },
      query: { from: 'toolkit', toolkitId: 'tk-1' },
    })
    expect(exerciseLocationFromToolkit('ex-1', 'tk-1', 'IN_PROGRESS')).toEqual({
      name: 'supervisor-exercise-detail',
      params: { id: 'ex-1' },
      query: { from: 'toolkit', toolkitId: 'tk-1' },
    })
    expect(exerciseLocationFromToolkit('ex-2', 'tk-1', 'UNDER_REVIEW')).toEqual({
      name: 'supervisor-submission',
      params: { id: 'ex-2' },
      query: { from: 'toolkit', toolkitId: 'tk-1' },
    })
    expect(exerciseLocationFromToolkit('ex-3', 'tk-1', 'APPROVED')).toEqual({
      name: 'supervisor-submission',
      params: { id: 'ex-3' },
      query: { from: 'toolkit', toolkitId: 'tk-1' },
    })
    expect(toolkitDetailLocation('tk-1')).toEqual({
      name: 'supervisor-toolkit-detail',
      params: { id: 'tk-1' },
    })
  })

  it('keeps the Toolkit origin on later exercise routes', () => {
    expect(preserveExerciseOriginQuery({ from: 'toolkit', toolkitId: 'tk-1' })).toEqual({
      from: 'toolkit',
      toolkitId: 'tk-1',
    })
    expect(preserveExerciseOriginQuery({ tab: 'IN_PROGRESS' })).toBeUndefined()
  })
})
