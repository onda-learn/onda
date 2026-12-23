import type postgres from 'postgres'
import { localDate, localMidnight } from '../review/local-day.ts'
import { asMember } from './member-sql.ts'
import type { Journal } from './request.ts'

// What a run is told of the journal (ADR-0027 decision 4): the entries of the last 7 days in full, and the day and title
// of up to 60 older ones. Read as the member, so RLS decides; a deleted entry is never sent.
export const RECENT_DAYS = 7
export const OLDER_ENTRIES = 60

export const journalOf = (
  sql: postgres.Sql,
  memberId: string,
  timeZone: string,
  now = new Date(),
): Promise<Journal> => {
  const since = localDate(localMidnight(now, timeZone, 1 - RECENT_DAYS), timeZone)
  return asMember(sql, memberId, true, async (tx) => ({
    recent: await tx<
      Journal['recent']
    >`select day::text, title, body from public.companion_journal_entries where member_id = ${memberId} and not is_deleted and day >= ${since} order by day desc`,
    older: await tx<
      Journal['older']
    >`select day::text, title from public.companion_journal_entries where member_id = ${memberId} and not is_deleted and day < ${since} order by day desc limit ${OLDER_ENTRIES}`,
  }))
}
