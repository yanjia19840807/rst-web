import { describe, expect, it } from 'vitest'

import { createSessionSchema } from '../schemas/session'

describe('createSessionSchema volume', () => {
  const schema = createSessionSchema(false)

  it('accepts a whole number of at least 1', () => {
    expect(
      schema.safeParse({
        toolkitId: 'tk-1',
        processedVolume: 12,
        reference: '',
        remarks: '',
      }).success,
    ).toBe(true)
  })

  it('rejects a decimal volume', () => {
    const result = schema.safeParse({
      toolkitId: 'tk-1',
      processedVolume: 1.5,
      reference: '',
      remarks: '',
    })
    expect(result.success).toBe(false)
    if (result.success) return
    expect(result.error.issues.some((issue) => issue.path.join('.') === 'processedVolume')).toBe(
      true,
    )
  })

  it('rejects a missing volume', () => {
    const result = schema.safeParse({
      toolkitId: 'tk-1',
      processedVolume: '',
      reference: '',
      remarks: '',
    })
    expect(result.success).toBe(false)
    if (result.success) return
    expect(result.error.issues.some((issue) => issue.path.join('.') === 'processedVolume')).toBe(
      true,
    )
  })

  it('rejects a volume below 1', () => {
    const result = schema.safeParse({
      toolkitId: 'tk-1',
      processedVolume: 0,
      reference: '',
      remarks: '',
    })
    expect(result.success).toBe(false)
    if (result.success) return
    expect(result.error.issues.some((issue) => issue.path.join('.') === 'processedVolume')).toBe(
      true,
    )
  })
})

describe('createSessionSchema reference', () => {
  it('allows an empty Reference when it is optional', () => {
    expect(
      createSessionSchema(false, false).safeParse({
        toolkitId: 'tk-1',
        processedVolume: 1,
        reference: '',
        remarks: '',
      }).success,
    ).toBe(true)
  })

  it('rejects an empty Reference when it is required', () => {
    const result = createSessionSchema(false, true).safeParse({
      toolkitId: 'tk-1',
      processedVolume: 1,
      reference: '  ',
      remarks: '',
    })
    expect(result.success).toBe(false)
    if (result.success) return
    expect(result.error.issues.some((issue) => issue.path.join('.') === 'reference')).toBe(true)
  })
})
