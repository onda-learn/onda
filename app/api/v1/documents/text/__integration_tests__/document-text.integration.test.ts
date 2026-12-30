import { describe, expect, it, vi } from 'vitest'
import { POST } from '@/app/api/v1/documents/text/route'
import { docx } from '@/tests/support/documents'
import { newCaller, setMember } from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

vi.mock('server-only', () => ({}))
const local = localStack()
process.env.SUPABASE_URL = local.url
process.env.SUPABASE_PUBLISHABLE_KEY = local.publishableKey

async function send(file: Uint8Array<ArrayBuffer>, token?: string, query = '?name=b%C3%A0i.docx') {
  const response = await POST(
    new Request(`http://onda.test/api/v1/documents/text${query}`, {
      method: 'POST',
      headers: token ? { authorization: `Bearer ${token}` } : {},
      body: file,
    }),
  )
  return { status: response.status, body: await response.json() }
}

const file = new Uint8Array(docx(['Xin chào']))
const tokenOf = async (caller: Awaited<ReturnType<typeof newCaller>>) =>
  (await caller.client.auth.getSession()).data.session!.access_token

describe('POST /api/v1/documents/text', () => {
  it('answers the text of a member’s file', async () => {
    const token = await tokenOf(await newCaller())
    expect(await send(file, token)).toEqual({ status: 200, body: { success: true, data: { text: 'Xin chào' } } })
    expect((await send(file, token, '')).body).toMatchObject({ error: 'invalid', issues: [{ field: 'name' }] })
    expect(await send(new Uint8Array(4 * 1024 * 1024 + 1), token)).toEqual({
      status: 413,
      body: { success: false, error: 'file_too_large' },
    })
  })

  it('refuses a caller who is signed out or suspended', async () => {
    const caller = await newCaller()
    const token = await tokenOf(caller)
    await setMember(caller.id, { status: 'suspended' })
    for (const sent of [send(file), send(file, token)])
      expect(await sent).toEqual({ status: 401, body: { success: false, error: 'unauthenticated' } })
  })
})
