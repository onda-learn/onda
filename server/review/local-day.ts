// Days in the organization's time zone (ADR-0005), as instants. The database holds no zone rule: the server hands it
// the two midnights of a day.
const parts = (t: number, timeZone: string) => {
  const p = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hourCycle: 'h23',
  }).formatToParts(new Date(t))
  // react-doctor-disable-next-line react-doctor/no-non-null-assertion-on-maybe-undefined-result -- these date options always give every part
  const n = (type: string) => Number(p.find((x) => x.type === type)!.value)
  return {
    year: n('year'),
    month: n('month'),
    day: n('day'),
    wall: Date.UTC(n('year'), n('month') - 1, n('day'), n('hour'), n('minute'), n('second')),
  }
}

// The zone's offset from UTC at an instant, in ms.
const offset = (t: number, timeZone: string) => parts(t, timeZone).wall - Math.floor(t / 1000) * 1000

// Midnight that starts the local day `plusDays` after the day of `at`. The offset is read twice: the first guess may
// fall on the other side of a clock change.
export function localMidnight(at: Date, timeZone: string, plusDays = 0): Date {
  const { year, month, day } = parts(at.getTime(), timeZone)
  const wall = Date.UTC(year, month - 1, day + plusDays)
  const guess = wall - offset(wall, timeZone)
  return new Date(wall - offset(guess, timeZone))
}

export const dayBounds = (at: Date, timeZone: string) => ({
  start: localMidnight(at, timeZone),
  end: localMidnight(at, timeZone, 1),
})

// The calendar date of an instant in the zone, as `YYYY-MM-DD`.
export function localDate(at: Date, timeZone: string): string {
  const { year, month, day } = parts(at.getTime(), timeZone)
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}
