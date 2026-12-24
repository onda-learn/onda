import { z } from 'zod'
import { avatarIds } from '@/features/shared/avatars'
import { locales } from '@/server/i18n/resolve-locale'

// Zod strips keys it does not know, so a form can never carry status or is_admin through.
export const avatarSchema = z.enum(avatarIds)
const displayName = z.string().trim().min(1).max(80)
const nickname = z
  .string()
  .trim()
  .max(80)
  .transform((v) => (v === '' ? null : v))

export const signInSchema = z.object({ email: z.email(), password: z.string().min(1) })
export const PASSWORD_MIN = 8
// First run: the name and password are required; the nickname and the avatar are optional and Onda never picks them.
export const firstRunSchema = z.object({
  displayName,
  nickname: nickname.optional(),
  avatar: avatarSchema.optional(),
  password: z.string().min(PASSWORD_MIN).max(72),
})

// The form shows one message per field, so it asks which field failed. A password failure is the default.
export function firstRunField(input: unknown, withPassword = true): 'displayName' | 'nickname' | 'password' {
  const r = (withPassword ? firstRunSchema : nameSchema).safeParse(input)
  const failed = (field: string) => !r.success && r.error.issues.some((i) => i.path[0] === field)
  return failed('displayName') ? 'displayName' : failed('nickname') ? 'nickname' : 'password'
}
// The code sign-in: the email asks for a code, and the eight digits come back with it.
export const codeRequestSchema = signInSchema.pick({ email: true })
export const codeSchema = z.object({
  email: z.email(),
  code: z
    .string()
    .trim()
    .regex(/^\d{8}$/),
})
// First run without a password: only the name is new.
export const nameSchema = firstRunSchema.pick({ displayName: true, nickname: true, avatar: true })
// A recovering member already has a name, so only the password is new.
export const passwordSchema = firstRunSchema.pick({ password: true })
// The two email links Studio sends. Any other type is not ours to accept.
export const emailLinkSchema = z.object({ token_hash: z.string().min(1), type: z.enum(['invite', 'recovery']) })
export const namesSchema = z.object({ displayName, nickname })
export const localeSchema = z.enum(locales)

export type SignInInput = z.infer<typeof signInSchema>
export type FirstRunInput = z.infer<typeof firstRunSchema>
export type PasswordInput = z.infer<typeof passwordSchema>
export type CodeRequestInput = z.infer<typeof codeRequestSchema>
export type CodeInput = z.infer<typeof codeSchema>
export type NameInput = z.infer<typeof nameSchema>
export type NamesInput = z.infer<typeof namesSchema>
