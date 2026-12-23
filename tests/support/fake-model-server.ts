import { FAKE_LONG_REPLY, FAKE_MARKDOWN_REPLY, FAKE_REPLY, startFakeModel, type FakeReply, type FakeRequest } from './fake-model.ts'

// Runs the fake OpenAI-compatible model as its own process, for the browser journey that needs a model.
// A message that asks for "markdown" gets a reply with Markdown in it. A message that asks for "slow" gets a long reply that a learner can stop midway; any other gets a short one.
// The first meeting is scripted by what the request holds: the greeting reads the learner's name with the tool, then says it;
// an answer about "logistics" or "feedback" is remembered, and the next question follows.
type Message = FakeRequest['body']['messages'][number]

const toolNameOf = (messages: Message[], toolCallId: string | undefined) =>
  messages.flatMap((m) => m.tool_calls ?? []).find((call) => call.id === toolCallId)?.function.name

// What the learner typed: the context and the memories travel after it, as untrusted blocks.
const typed = (message: Message | undefined) => (message?.content ?? '').split('<untrusted ')[0]!

function respond(request: FakeRequest): FakeReply {
  const messages = request.body.messages
  const last = messages.at(-1)
  if (last?.role === 'tool') {
    const tool = toolNameOf(messages, last.tool_call_id)
    if (last.content.startsWith('SKILL: First meeting')) return { parts: [], toolCalls: [{ id: 'call-learner', name: 'get_learner', arguments: '{}' }] }
    if (tool === 'get_learner') {
      const learner = JSON.parse(/>(\{.*\})</.exec(last.content)?.[1] ?? '{}') as { display_name?: string; nickname?: string }
      return { parts: [`Hi ${learner.nickname ?? learner.display_name}! `, 'What work do you do?'] }
    }
    if (tool === 'remember') return { parts: [typed(messages.findLast((m) => m.role === 'user')).includes('logistics') ? 'Thanks. What do you want to get better at?' : 'Good. I will keep that in mind.'] }
  }
  const asked = typed(last).toLowerCase()
  if (last?.role === 'user' && asked.includes('logistics')) return { parts: [], toolCalls: [{ id: 'call-work', name: 'remember', arguments: '{"text":"Works in logistics"}' }] }
  if (last?.role === 'user' && asked.includes('feedback')) return { parts: [], toolCalls: [{ id: 'call-goal', name: 'remember', arguments: '{"text":"Wants to give clearer feedback"}' }] }
  if (asked.includes('markdown')) return { parts: [FAKE_MARKDOWN_REPLY.text] }
  return asked.includes('slow') ? { parts: FAKE_LONG_REPLY.parts, pauseMs: 400 } : { parts: FAKE_REPLY.parts, pauseMs: 250 }
}

await startFakeModel(respond, Number(process.env.FAKE_MODEL_PORT))
console.log('fake model ready')
