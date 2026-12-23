// AD-10: every action and service function returns this shape.
export const errorCodes = [
  'unauthenticated',
  'forbidden',
  'not_found',
  'conflict',
  'invalid',
  'unavailable',
  'no_model',
  'daily_limit',
] as const
export type ErrorCode = (typeof errorCodes)[number]

export type Result<T> = { success: true; data: T } | { success: false; error: ErrorCode }

export const ok = <T>(data: T): Result<T> => ({ success: true, data })
export const fail = (error: ErrorCode): Result<never> => ({ success: false, error })
