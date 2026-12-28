import { z } from 'zod'
import { MAX_QUESTIONS_SHOWN } from '@/server/lessons/lesson-content'

export const visitCountSchema = z.number().int().min(1).max(MAX_QUESTIONS_SHOWN)

// The number of questions in a visit's link. A missing, repeated or impossible one means the present number.
export function visitCountFrom(value: string | string[] | undefined, present: number): number {
  const digits = typeof value === 'string' && /^\d+$/.test(value)
  const parsed = visitCountSchema.safeParse(digits ? Number(value) : undefined)
  return parsed.success ? parsed.data : present
}
