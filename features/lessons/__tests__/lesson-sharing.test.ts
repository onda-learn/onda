import { describe, expect, it } from 'vitest'
import { moveFailure } from '@/features/lessons/services/lesson-sharing'
import { sqlstates } from '@/server/sqlstates'

describe('moveFailure', () => {
  it('answers a lesson that breaks the publication rules as invalid', () => {
    expect(moveFailure('shareLesson', { code: sqlstates.lessonNotPublishable, message: '' })).toEqual({
      success: false,
      error: 'invalid',
    })
  })
})
