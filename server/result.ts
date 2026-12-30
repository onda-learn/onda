// AD-10: every action and service function returns this shape.
export const errorCodes = [
  'unauthenticated',
  'forbidden',
  // An active member whose admin right is gone. `forbidden` ends the session on screen, this does not.
  'not_admin',
  'not_found',
  'conflict',
  'invalid',
  'unavailable',
  'no_model',
  'daily_limit',
  // An author's file that gives no text for a reference.
  'unsupported_file',
  'file_too_large',
  'file_no_text',
  'file_unreadable',
  'text_too_long',
] as const
export type ErrorCode = (typeof errorCodes)[number]

// What a refusal says beyond its code, for a caller that has to correct its input.
export type Issue = { field: string; message: string; rule?: string }

export type Result<T> = { success: true; data: T } | { success: false; error: ErrorCode; issues?: Issue[] }

export const ok = <T>(data: T): Result<T> => ({ success: true, data })
export const fail = (error: ErrorCode, issues?: Issue[]): Result<never> =>
  issues ? { success: false, error, issues } : { success: false, error }
