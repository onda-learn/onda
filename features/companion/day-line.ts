import { dayKind } from '@/features/companion/conversation'
import { localDate } from '@/server/review/local-day'

// The words of a day line (E10-REQ-41): today, yesterday, or the date in the interface language. A day is a calendar day in the
// organization's time zone, as `YYYY-MM-DD`. A date from another year carries its year. `t` and `format` are next-intl's, from
// a component or from the server.
type Words = {
  t: (key: 'dayToday' | 'dayYesterday') => string
  format: {
    dateTime: (date: Date, options: { timeZone: string; day: 'numeric'; month: 'long'; year?: 'numeric' }) => string
  }
}

export const dayLineWith =
  ({ t, format }: Words, timeZone: string, now = new Date()) =>
  (day: string) => {
    const today = localDate(now, timeZone)
    const kind = dayKind(day, today)
    if (kind === 'today') return t('dayToday')
    if (kind === 'yesterday') return t('dayYesterday')
    // Noon UTC on the day, read in UTC, so no zone moves it to a neighbouring date.
    return format.dateTime(new Date(`${day}T12:00:00Z`), {
      timeZone: 'UTC',
      day: 'numeric',
      month: 'long',
      ...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' as const }),
    })
  }
