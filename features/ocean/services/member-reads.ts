import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { fail, ok, type Result } from '@/server/result'
import { organizationTimeZone } from '@/server/settings/time-zone'
import type { Database } from '@/server/supabase/database.types'
import { readAll } from '@/server/supabase/read-all'
import { buildOceanView } from './build-ocean-view'
import { treasureIds, type TreasureId } from './treasures'

type Client = SupabaseClient<Database>

export type MemberListEntry = {
  id: string
  name: string
  avatar: string | null
  isYou: boolean
  treasures: TreasureId[]
}
export type MemberOcean = {
  name: string
  avatar: string | null
  pieces: number
  visitorKey: string
  treasures: TreasureId[]
}

const toTreasures = (items: number[]) => items.flatMap((n) => treasureIds[n - 1] ?? [])

export async function getMemberList(client: Client, memberId: string): Promise<Result<MemberListEntry[]>> {
  const { rows, error } = await readAll((from, to) => client.rpc('member_list').order('place').range(from, to))
  if (error) {
    console.error('member_list', error.code, error.message)
    return fail('unavailable')
  }
  return ok(
    rows.map(({ id, name, avatar, items }) => ({
      id,
      name,
      avatar,
      isYou: id === memberId,
      treasures: toTreasures(items),
    })),
  )
}

export async function getMemberOcean(client: Client, memberId: string): Promise<Result<MemberOcean>> {
  // Lowercase, so an address typed in capitals gives the same visitors.
  const id = z.uuid().toLowerCase().safeParse(memberId)
  if (!id.success) return fail('not_found')
  const { data, error } = await client.rpc('member_ocean', { p_member: id.data }).maybeSingle()
  if (error) {
    console.error('member_ocean', error.code, error.message)
    return fail('unavailable')
  }
  if (!data) return fail('not_found')
  const { visitorKey } = buildOceanView(
    { completions: [], attempts: [], ratings: [], activityCounts: {}, titles: {} },
    organizationTimeZone(),
    new Date().toISOString(),
    id.data,
  )
  const { name, avatar, pieces, items } = data
  return ok({ name, avatar, pieces, visitorKey, treasures: toTreasures(items) })
}
