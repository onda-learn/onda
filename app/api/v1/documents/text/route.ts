import { memberFromRequest } from '@/server/api/member-from-request'
import { readBytes } from '@/server/api/read-body'
import { answer } from '@/server/api/respond'
import { documentText, MAX_DOCUMENT_BYTES } from '@/server/lessons/document-text'
import { fail } from '@/server/result'

// The body is the file itself and ?name= its name. Nothing is stored (ADR-0051).
export async function POST(request: Request) {
  return answer(async () => {
    const member = await memberFromRequest(request)
    if (!member.success) return member
    const name = new URL(request.url).searchParams.get('name')
    if (!name) return fail('invalid', [{ field: 'name', message: 'Name the file' }])
    const bytes = await readBytes(request, MAX_DOCUMENT_BYTES)
    return bytes ? documentText(bytes, name) : fail('file_too_large')
  })
}
