import { z } from 'zod'
import { locales } from '@/server/i18n/resolve-locale'

// Zod strips keys it does not know, so a form can never carry status or is_admin through.
const displayName = z.string().trim().min(1).max(80)
const nickname = z
  .string()
  .trim()
  .max(80)
  .transform((v) => (v === '' ? null : v))

export const signInSchema = z.object({ email: z.email(), password: z.string().min(1) })
export const PASSWORD_MIN = 8
export const firstRunSchema = z.object({ displayName, password: z.string().min(PASSWORD_MIN).max(72) })

// The form shows one message per field, so it asks which field failed. A password failure is the default.
export function firstRunField(input: unknown): 'displayName' | 'password' {
  const r = firstRunSchema.safeParse(input)
  return !r.success && r.error.issues.some((i) => i.path[0] === 'displayName') ? 'displayName' : 'password'
}
export const namesSchema = z.object({ displayName, nickname })
export const localeSchema = z.enum(locales)

export type SignInInput = z.infer<typeof signInSchema>
export type FirstRunInput = z.infer<typeof firstRunSchema>
export type NamesInput = z.infer<typeof namesSchema>
