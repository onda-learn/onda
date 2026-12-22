import { z } from 'zod'
import { avatarIds } from '@/features/shared/avatars'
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
// The code sign-in: the email asks for a code, and the six digits come back with it.
export const codeRequestSchema = signInSchema.pick({ email: true })
export const codeSchema = z.object({ email: z.email(), code: z.string().trim().regex(/^\d{6}$/) })
// First run without a password: only the name is new.
export const nameSchema = firstRunSchema.pick({ displayName: true })
// A recovering member already has a name, so only the password is new.
export const passwordSchema = firstRunSchema.pick({ password: true })
// The two email links Studio sends. Any other type is not ours to accept.
export const emailLinkSchema = z.object({ token_hash: z.string().min(1), type: z.enum(['invite', 'recovery']) })
export const namesSchema = z.object({ displayName, nickname })
export const localeSchema = z.enum(locales)
export const avatarSchema = z.enum(avatarIds)

export type SignInInput = z.infer<typeof signInSchema>
export type FirstRunInput = z.infer<typeof firstRunSchema>
export type PasswordInput = z.infer<typeof passwordSchema>
export type CodeRequestInput = z.infer<typeof codeRequestSchema>
export type CodeInput = z.infer<typeof codeSchema>
export type NameInput = z.infer<typeof nameSchema>
export type NamesInput = z.infer<typeof namesSchema>
