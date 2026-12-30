import { fail, type ErrorCode, type Result } from '@/server/result'

const statuses: Record<ErrorCode, number> = {
  unauthenticated: 401,
  forbidden: 403,
  not_admin: 403,
  not_found: 404,
  conflict: 409,
  invalid: 422,
  daily_limit: 429,
  unavailable: 503,
  no_model: 503,
  unsupported_file: 415,
  file_too_large: 413,
  file_no_text: 422,
  file_unreadable: 422,
  text_too_long: 422,
}

// Answers carry tokens and member data, so nothing between keeps them.
export const respond = (result: Result<unknown>) =>
  Response.json(result, {
    status: result.success ? 200 : statuses[result.error],
    headers: { 'Cache-Control': 'no-store' },
  })

// A throw would answer with a page. The API always answers with the result shape.
export async function answer(work: () => Promise<Result<unknown>>) {
  try {
    return respond(await work())
  } catch (error) {
    console.error(`api: ${error instanceof Error ? error.message : 'unknown error'}`)
    return respond(fail('unavailable'))
  }
}
