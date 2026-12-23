// The organization's time zone (ADR-0005): an IANA name from `ONDA_TIME_ZONE`, UTC when unset.
// A wrong name stops the request with a clear message: a silent fallback would move every learning day.
export function organizationTimeZone(value: string | undefined = process.env.ONDA_TIME_ZONE): string {
  if (!value) return 'UTC'
  try {
    new Intl.DateTimeFormat('en', { timeZone: value })
  } catch {
    throw new Error(
      `ONDA_TIME_ZONE is "${value}", which is not an IANA time zone name such as "Asia/Ho_Chi_Minh" or "UTC".`,
    )
  }
  return value
}
