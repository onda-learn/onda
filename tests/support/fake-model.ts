import { createServer, type IncomingMessage } from 'node:http'
import type { AddressInfo } from 'node:net'

// A fake OpenAI-compatible endpoint: chat completions as a server-sent event stream. A test scripts each
// reply by the request it receives, and reads back every request the endpoint saw.
export type FakeReply =
  // `toolCalls`: the reply asks for these calls, the way an OpenAI-compatible endpoint streams them.
  | {
      parts?: string[]
      toolCalls?: { id: string; name: string; arguments: string }[]
      pauseMs?: number
      usage?: { prompt: number; completion: number; cached?: number } | null
      finish?: 'stop' | 'length'
      model?: string
    }
  | { status: number }
  | { hang: true }
  // The images route: the bytes of the one image it returns, base64.
  | { imageBase64: string }
  // The chat route of an image model: one JSON reply holding the picture as a data URL in `message.images`, or none (null).
  | { chatImageBase64: string | null }

export type FakeRequest = {
  path: string
  authorization: string | undefined
  body: {
    model: string
    // The embeddings route: the texts to embed.
    input?: string[]
    // The images route: the prompt.
    prompt?: string
    modalities?: string[]
    max_tokens?: number
    stream?: boolean
    messages: {
      role: string
      content: string
      tool_calls?: { id: string; function: { name: string; arguments: string } }[]
      tool_call_id?: string
    }[]
    tools?: { type: string; function: { name: string; description?: string; parameters?: unknown } }[]
  }
}
export type FakeModel = { baseUrl: string; requests: FakeRequest[]; close: () => Promise<void> }

// The vector of the embeddings route: a bag of words hashed into EMBEDDING_SIZE slots, accents removed, length one.
// Texts that share words are close, so a test can predict which piece ranks first.
export const EMBEDDING_SIZE = 256
export function fakeEmbedding(text: string): number[] {
  const vector = new Array<number>(EMBEDDING_SIZE).fill(0)
  for (const word of text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)) {
    let h = 0
    for (const c of word) h = (h * 31 + c.charCodeAt(0)) % 1_000_003
    vector[h % EMBEDDING_SIZE]! += 1
  }
  const length = Math.hypot(...vector) || 1
  return vector.map((v) => v / length)
}

const readBody = (req: IncomingMessage) =>
  new Promise<string>((resolve) => {
    let raw = ''
    req.on('data', (chunk) => (raw += chunk))
    req.on('end', () => resolve(raw))
  })

// What the browser journey's model says: a short reply in a few parts, and a long one that a learner can stop midway.
export const FAKE_REPLY = {
  parts: ['Because ', 'of ', 'traffic ', 'gives ', 'a cause.'],
  text: 'Because of traffic gives a cause.',
}
// A reply that holds Markdown: bold, a short list, a long code span, and an image that must not load.
export const FAKE_MARKDOWN_REPLY = {
  text: 'The **cause** comes first:\n\n- say it\n- then ask\n\n`averyveryverylongcodespanaveryveryverylongcodespanaveryveryverylongcodespan`\n\n![tracker](http://127.0.0.1:1/tracker.png)',
  bold: 'cause',
  items: ['say it', 'then ask'],
}
// What the author agent's model writes into a draft, and says: a message that asks to "write the draft" makes it read the draft,
// save the title, the slides and the quiz, and reply. Any other message gets a question, as in an interview.
export const FAKE_DRAFT = {
  title: 'Giving feedback that helps',
  goal: 'Say what you saw, then ask a question.',
  slide: 'Say what you saw',
  question: 'Which sentence describes what you saw?',
  correct: 'You spoke over Minh twice.',
  reply: 'I wrote a first draft.',
  ask: 'Who is this lesson for?',
}
export const FAKE_LONG_REPLY = {
  first: 'Slowly',
  parts: ['Slowly ', ...Array.from({ length: 40 }, (_, i) => `word${i} `)],
}

export async function startFakeModel(
  respond: (request: FakeRequest, call: number) => FakeReply | Promise<FakeReply> = () => ({}),
  port = 0,
): Promise<FakeModel> {
  const requests: FakeRequest[] = []
  const server = createServer(async (req, res) => {
    const request: FakeRequest = {
      path: req.url ?? '',
      authorization: req.headers.authorization,
      body: JSON.parse(await readBody(req)),
    }
    requests.push(request)
    const reply = await respond(request, requests.length)
    if ('hang' in reply) return
    if ('status' in reply) {
      res.writeHead(reply.status, { 'content-type': 'application/json' })
      return res.end(JSON.stringify({ error: { message: 'provider-secret-text', type: 'fake' } }))
    }
    if ('imageBase64' in reply) {
      res.writeHead(200, { 'content-type': 'application/json' })
      return res.end(JSON.stringify({ created: 1, data: [{ b64_json: reply.imageBase64 }] }))
    }
    if ('chatImageBase64' in reply) {
      res.writeHead(200, { 'content-type': 'application/json' })
      const images =
        reply.chatImageBase64 === null
          ? {}
          : { images: [{ type: 'image_url', image_url: { url: `data:image/png;base64,${reply.chatImageBase64}` } }] }
      return res.end(
        JSON.stringify({
          id: 'fake-1',
          object: 'chat.completion',
          created: 1,
          model: request.body.model,
          choices: [
            {
              index: 0,
              finish_reason: 'stop',
              message: { role: 'assistant', content: 'Here is your image.', ...images },
            },
          ],
        }),
      )
    }
    // A test scripts the embeddings route with the same replies: a status is an error, anything else the vectors.
    if (request.path.endsWith('/embeddings')) {
      res.writeHead(200, { 'content-type': 'application/json' })
      const input = request.body.input ?? []
      return res.end(
        JSON.stringify({
          object: 'list',
          model: request.body.model,
          data: input.map((text, index) => ({ object: 'embedding', index, embedding: fakeEmbedding(text) })),
          usage: { prompt_tokens: input.length, total_tokens: input.length },
        }),
      )
    }
    res.writeHead(200, { 'content-type': 'text/event-stream' })
    const chunk = (choices: unknown[], usage?: unknown) =>
      res.write(
        `data: ${JSON.stringify({ id: 'fake-1', object: 'chat.completion.chunk', created: 1, model: reply.model ?? 'fake-model', choices, ...(usage ? { usage } : {}) })}\n\n`,
      )
    chunk([{ index: 0, delta: { role: 'assistant', content: '' }, finish_reason: null }])
    for (const [i, part] of (reply.parts ?? ['Fake reply.']).entries()) {
      if (i > 0) await new Promise((resolve) => setTimeout(resolve, reply.pauseMs ?? 0))
      if (res.destroyed) return
      chunk([{ index: 0, delta: { content: part }, finish_reason: null }])
    }
    for (const [index, c] of (reply.toolCalls ?? []).entries()) {
      chunk([
        {
          index: 0,
          delta: {
            tool_calls: [{ index, id: c.id, type: 'function', function: { name: c.name, arguments: c.arguments } }],
          },
          finish_reason: null,
        },
      ])
    }
    chunk([{ index: 0, delta: {}, finish_reason: reply.toolCalls?.length ? 'tool_calls' : (reply.finish ?? 'stop') }])
    const usage = reply.usage === undefined ? { prompt: 5, completion: 3 } : reply.usage
    if (usage)
      chunk([], {
        prompt_tokens: usage.prompt,
        completion_tokens: usage.completion,
        total_tokens: usage.prompt + usage.completion,
        prompt_tokens_details: { cached_tokens: usage.cached ?? 0 },
      })
    res.write('data: [DONE]\n\n')
    res.end()
  })
  await new Promise<void>((resolve) => server.listen(port, '127.0.0.1', resolve))
  return {
    baseUrl: `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`,
    requests,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve())
        server.closeAllConnections()
      }),
  }
}
