import { organizationTimeZone } from '../settings/time-zone.ts'

// What the review code knows of time: the instant and the organization's zone. Tests inject their own.
export type Clock = { now: () => Date; timeZone: string }

export const systemClock = (): Clock => ({ now: () => new Date(), timeZone: organizationTimeZone() })
