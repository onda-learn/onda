import {
  FAKE_DRAFT,
  FAKE_LONG_REPLY,
  FAKE_MARKDOWN_REPLY,
  FAKE_REPLY,
  startFakeModel,
  type FakeReply,
  type FakeRequest,
} from './fake-model.ts'

// Runs the fake OpenAI-compatible model as its own process, for the browser journey that needs a model.
// A message that asks for "markdown" gets a reply with Markdown in it. A message that asks for "slow" gets a long reply that a learner can stop midway; any other gets a short one.
// The first meeting is scripted by what the request holds: the greeting reads the learner's name with the tool, then says it;
// an answer about "logistics" or "feedback" is remembered, and the next question follows.
type Message = FakeRequest['body']['messages'][number]

const toolNameOf = (messages: Message[], toolCallId: string | undefined) =>
  messages.flatMap((m) => m.tool_calls ?? []).find((call) => call.id === toolCallId)?.function.name

// What the learner typed: the context and the memories travel after it, as untrusted blocks.
const typed = (message: Message | undefined) => (message?.content ?? '').split('<untrusted ')[0]!

// The author agent: its tools tell it from Mây. Each saving tool takes the version the last tool returned.
const call = (name: string, input: unknown): FakeReply => ({
  parts: [],
  toolCalls: [
    { id: `call-${name}-${Object.values(input as object)[0] ?? ''}`, name, arguments: JSON.stringify(input) },
  ],
})
const quiz = (version: number) =>
  call('set_quiz', {
    version,
    questions: [
      {
        prompt: FAKE_DRAFT.question,
        choices: [
          { text: 'You were rude.', explanation: 'A verdict.' },
          { text: FAKE_DRAFT.correct, explanation: 'What happened.' },
        ],
        correct_index: 1,
      },
    ],
  })
function author(messages: Message[]): FakeReply {
  const last = messages.at(-1)
  if (last?.role === 'tool') {
    // A loaded skill's result holds no version, so take the newest one any tool returned.
    const version =
      messages
        .map((m) => (m.role === 'tool' ? />(\{.*\})</.exec(m.content)?.[1] : undefined))
        .map((json) => (JSON.parse(json ?? '{}') as { version?: number }).version)
        .findLast((v) => v !== undefined) ?? 1
    switch (toolNameOf(messages, last.tool_call_id)) {
      case 'read_draft':
        return call('set_lesson_basics', { version, title: FAKE_DRAFT.title, goal: FAKE_DRAFT.goal })
      case 'set_lesson_basics':
        return call('load_skill', { name: 'designing-slides' })
      case 'set_slides':
        return call('load_skill', { name: 'writing-quiz-questions' })
      case 'load_skill':
        if (last.content.startsWith('SKILL: Writing quiz')) return quiz(version)
        return call('set_slides', {
          version,
          slides: [
            { layout: 'title', title: FAKE_DRAFT.title },
            { layout: 'points', title: FAKE_DRAFT.slide, points: ['One', 'Two'] },
          ],
        })
      default:
        return { parts: [FAKE_DRAFT.reply] }
    }
  }
  const asked = typed(last).toLowerCase()
  // "slow": a long reply that the author can stop, to see the draft held read-only while a run is active.
  if (asked.includes('slow')) return { parts: FAKE_LONG_REPLY.parts, pauseMs: 400 }
  return asked.includes('write the draft') ? call('read_draft', {}) : { parts: [FAKE_DRAFT.ask] }
}

function respond(request: FakeRequest): FakeReply {
  const messages = request.body.messages
  if (request.body.tools?.some((t) => t.function.name === 'read_draft')) return author(messages)
  const last = messages.at(-1)
  if (last?.role === 'tool') {
    const tool = toolNameOf(messages, last.tool_call_id)
    if (last.content.startsWith('SKILL: First meeting'))
      return { parts: [], toolCalls: [{ id: 'call-learner', name: 'get_learner', arguments: '{}' }] }
    if (tool === 'get_learner') {
      const learner = JSON.parse(/>(\{.*\})</.exec(last.content)?.[1] ?? '{}') as {
        display_name?: string
        nickname?: string
      }
      return { parts: [`Hi ${learner.nickname ?? learner.display_name}! `, 'What work do you do?'] }
    }
    if (tool === 'remember')
      return {
        parts: [
          typed(messages.findLast((m) => m.role === 'user')).includes('logistics')
            ? 'Thanks. What do you want to get better at?'
            : 'Good. I will keep that in mind.',
        ],
      }
  }
  const asked = typed(last).toLowerCase()
  if (last?.role === 'user' && asked.includes('logistics'))
    return { parts: [], toolCalls: [{ id: 'call-work', name: 'remember', arguments: '{"text":"Works in logistics"}' }] }
  if (last?.role === 'user' && asked.includes('feedback'))
    return {
      parts: [],
      toolCalls: [{ id: 'call-goal', name: 'remember', arguments: '{"text":"Wants to give clearer feedback"}' }],
    }
  if (asked.includes('markdown')) return { parts: [FAKE_MARKDOWN_REPLY.text] }
  return asked.includes('slow')
    ? { parts: FAKE_LONG_REPLY.parts, pauseMs: 400 }
    : { parts: FAKE_REPLY.parts, pauseMs: 250 }
}

await startFakeModel(respond, Number(process.env.FAKE_MODEL_PORT))
console.log('fake model ready')
