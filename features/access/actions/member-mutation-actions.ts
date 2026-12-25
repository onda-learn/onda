'use server'

import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import {
  avatarSchema,
  firstRunSchema,
  localeSchema,
  nameSchema,
  namesSchema,
  passwordSchema,
} from '@/features/access/schemas'
import { requireSession } from '@/features/access/services/current-member'
import {
  completeFirstRun,
  saveAvatar,
  saveLocale,
  setPassword,
  updateNames,
} from '@/features/access/services/member-service'
import { isLocale } from '@/server/i18n/resolve-locale'
import { setVisitorLocale, VISITOR_LOCALE_COOKIE } from '@/server/i18n/visitor-locale'
import { fail, type Result } from '@/server/result'
import { signInMethod } from '@/server/settings/sign-in-method'

// The new language or name shows on the next render of every page.
const refreshed = (result: Result<null>) => {
  if (result.success) revalidatePath('/', 'layout')
  return result
}

export async function completeFirstRunAction(form: FormData): Promise<Result<null>> {
  const session = await requireSession()
  if (!session.success) return session
  // With a code sign-in there is no password to set: the schema keeps only the name.
  const input = (signInMethod() === 'otp' ? nameSchema : firstRunSchema).safeParse(Object.fromEntries(form))
  if (!input.success) return fail('invalid')
  const visitor = (await cookies()).get(VISITOR_LOCALE_COOKIE)?.value
  const locale = isLocale(visitor) ? visitor : undefined
  return refreshed(await completeFirstRun(session.data.client, session.data.memberId, input.data, locale))
}

export async function setPasswordAction(form: FormData): Promise<Result<null>> {
  if (signInMethod() !== 'password') return fail('invalid')
  const session = await requireSession()
  if (!session.success) return session
  const input = passwordSchema.safeParse(Object.fromEntries(form))
  if (!input.success) return fail('invalid')
  return setPassword(session.data.client, session.data.memberId, input.data)
}

export async function updateNamesAction(form: FormData): Promise<Result<null>> {
  const session = await requireSession()
  if (!session.success) return session
  const input = namesSchema.safeParse(Object.fromEntries(form))
  if (!input.success) return fail('invalid')
  return refreshed(await updateNames(session.data.client, session.data.memberId, input.data))
}

export async function saveLocaleAction(locale: string): Promise<Result<null>> {
  const session = await requireSession()
  if (!session.success) return session
  const input = localeSchema.safeParse(locale)
  if (!input.success) return fail('invalid')
  const result = await saveLocale(session.data.client, session.data.memberId, input.data)
  if (result.success) await setVisitorLocale(input.data)
  return refreshed(result)
}

// No session: the visitor is not signed in yet, and nothing reaches the database.
export async function setVisitorLocaleAction(locale: string): Promise<Result<null>> {
  if (!isLocale(locale)) return fail('invalid')
  await setVisitorLocale(locale)
  return { success: true, data: null }
}

export async function saveAvatarAction(avatar: string): Promise<Result<null>> {
  const session = await requireSession()
  if (!session.success) return session
  const input = avatarSchema.safeParse(avatar)
  if (!input.success) return fail('invalid')
  return refreshed(await saveAvatar(session.data.client, session.data.memberId, input.data))
}
