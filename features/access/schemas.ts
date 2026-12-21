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
export const firstRunSchema = z.object({ displayName, password: z.string().min(8).max(72) })
export const namesSchema = z.object({ displayName, nickname })
export const localeSchema = z.enum(locales)

export type SignInInput = z.infer<typeof signInSchema>
export type FirstRunInput = z.infer<typeof firstRunSchema>
export type NamesInput = z.infer<typeof namesSchema>
