import { afterEach, describe, expect, it, vi } from 'vitest'
import { readStart } from '../storage.ts'

const file = { id: 'f', purpose: 'video' as const }
const client = {
  storage: {
    from: () => ({ createSignedUrls: async () => ({ data: [{ path: 'f', signedUrl: 'http://x/f' }], error: null }) }),
  },
} as unknown as Parameters<typeof readStart>[0]

afterEach(() => vi.unstubAllGlobals())

describe('reading the start of an object', () => {
  it('stops and cancels when the server ignores the range and sends everything', async () => {
    let pulled = 0
    const cancel = vi.fn()
    const endless = new ReadableStream<Uint8Array>(
      { pull: (c) => c.enqueue(new Uint8Array(5).fill(++pulled)), cancel },
      { highWaterMark: 0 },
    )
    const fetched = vi.fn(async (...request: [string, RequestInit]) => (void request, new Response(endless)))
    vi.stubGlobal('fetch', fetched)
    expect(await readStart(client, file, 12)).toEqual({
      success: true,
      data: new Uint8Array([1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3]),
    })
    const init = fetched.mock.calls[0]![1]
    expect(init.headers).toEqual({ Range: 'bytes=0-11' })
    expect(init.signal!.aborted).toBe(true)
    expect(pulled).toBe(3)
    expect(cancel).toHaveBeenCalled()
  })

  // Next.js hands out one branch of a copied body, whose cancel waits for the other branch.
  it('does not wait for a body that another reader holds', async () => {
    const [branch] = new ReadableStream<Uint8Array>({ pull: (c) => c.enqueue(new Uint8Array(20)) }).tee()
    vi.stubGlobal('fetch', async () => new Response(branch))
    expect(await readStart(client, file, 12)).toEqual({ success: true, data: new Uint8Array(12) })
  }, 2000)
})
