import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { newAttemptId } from '@/features/learning/new-attempt-id'

describe('newAttemptId', () => {
  it('makes a distinct uuid the server accepts, without crypto.randomUUID', () => {
    const ids = Array.from({ length: 50 }, newAttemptId)
    expect(new Set(ids).size).toBe(50)
    for (const id of ids) expect(z.uuid().safeParse(id).success).toBe(true)
  })
})
