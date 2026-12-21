'use server'

import { revalidatePath } from 'next/cache'
import { avatarSchema, firstRunSchema, localeSchema, namesSchema, passwordSchema } from '@/features/access/schemas'
import { requireSession } from '@/features/access/services/current-member'
import { completeFirstRun, saveAvatar, saveLocale, setPassword, updateNames } from '@/features/access/services/member-service'
import { fail, type Result } from '@/server/result'

// The new language or name shows on the next render of every page.
const refreshed = (result: Result<null>) => {
  if (result.success) revalidatePath('/', 'layout')
  return result
}

export async function completeFirstRunAction(form: FormData): Promise<Result<null>> {
  const session = await requireSession()
  if (!session.success) return session
  const input = firstRunSchema.safeParse(Object.fromEntries(form))
  if (!input.success) return fail('invalid')
  return refreshed(await completeFirstRun(session.data.client, session.data.memberId, input.data))
}

export async function setPasswordAction(form: FormData): Promise<Result<null>> {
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
  return refreshed(await saveLocale(session.data.client, session.data.memberId, input.data))
}

export async function saveAvatarAction(avatar: string): Promise<Result<null>> {
  const session = await requireSession()
  if (!session.success) return session
  const input = avatarSchema.safeParse(avatar)
  if (!input.success) return fail('invalid')
  return refreshed(await saveAvatar(session.data.client, session.data.memberId, input.data))
}
