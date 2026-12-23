import { describe, expect, it } from 'vitest'
import { getLessonConversation } from '@/features/companion/services/lesson-conversation'
import { newThread, textParts } from '@/tests/support/agents'
import { draftLesson, insert, newCaller } from '@/tests/support/onda-db'

const ended = { status: 'completed', finished_at: new Date().toISOString() }

describe('getLessonConversation (E04-REQ-26)', () => {
  it('is empty before the learner writes', async () => {
    const member = await newCaller()
    const lessonId = await draftLesson()
    expect(await getLessonConversation(member.client, member.id, lessonId)).toEqual({
      success: true,
      data: { messages: [], activeRunId: null, failed: false },
    })
  })

  it('returns the learner’s messages and Mây’s replies in order, as text', async () => {
    const member = await newCaller()
    const lessonId = await draftLesson()
    const thread = await newThread(member.id, {
      conversation: { agent_key: 'may', lesson_id: lessonId },
      run: ended,
      text: 'Explain this part.',
    })
    await insert('agent_messages', {
      id: crypto.randomUUID(),
      conversation_id: thread.conversationId,
      member_id: member.id,
      run_id: thread.runId,
      role: 'assistant',
      content: textParts('Sure.'),
    })
    const read = await getLessonConversation(member.client, member.id, lessonId)
    expect(read).toEqual({
      success: true,
      data: {
        messages: [
          {
            id: thread.messageId,
            role: 'user',
            text: 'Explain this part.',
            context: null,
            at: expect.any(String),
            seq: expect.any(Number),
          },
          {
            id: expect.any(String),
            role: 'assistant',
            text: 'Sure.',
            context: null,
            at: expect.any(String),
            seq: expect.any(Number),
          },
        ],
        activeRunId: null,
        failed: false,
      },
    })
  })

  it('leaves out the messages that only hold a tool call, so a run with a skill or a tool shows one reply', async () => {
    const member = await newCaller()
    const lessonId = await draftLesson()
    const thread = await newThread(member.id, {
      conversation: { agent_key: 'may', lesson_id: lessonId },
      run: ended,
      text: 'Explain this part.',
    })
    const add = (role: string, content: unknown) =>
      insert('agent_messages', {
        id: crypto.randomUUID(),
        conversation_id: thread.conversationId,
        member_id: member.id,
        run_id: thread.runId,
        role,
        content,
      })
    await add('assistant', [
      { type: 'tool-call', toolCallId: 'c1', toolName: 'load_skill', input: { name: 'explain-passage' } },
    ])
    await add('tool', [
      {
        type: 'tool-result',
        toolCallId: 'c1',
        toolName: 'load_skill',
        output: { type: 'json', value: { skill: 'explain-passage', instructions: 'SKILL: x' } },
      },
    ])
    await add('assistant', textParts('Here you go.'))
    const read = await getLessonConversation(member.client, member.id, lessonId)
    expect(read.success && read.data.messages.map((m) => [m.role, m.text])).toEqual([
      ['user', 'Explain this part.'],
      ['assistant', 'Here you go.'],
    ])
  })

  it('returns a fixed reply as its topic, with no text, for the screen to word in the learner’s language (E04-REQ-84)', async () => {
    const member = await newCaller()
    const lessonId = await draftLesson()
    const thread = await newThread(member.id, {
      conversation: { agent_key: 'may', lesson_id: lessonId },
      run: ended,
      text: 'a question',
    })
    await insert('agent_messages', {
      id: crypto.randomUUID(),
      conversation_id: thread.conversationId,
      member_id: member.id,
      run_id: thread.runId,
      role: 'assistant',
      content: [{ type: 'declined', topic: 'sexual' }],
    })
    const read = await getLessonConversation(member.client, member.id, lessonId)
    expect(read.success && read.data.messages.at(-1)).toEqual({
      id: expect.any(String),
      role: 'assistant',
      text: '',
      context: null,
      declined: 'sexual',
      at: expect.any(String),
      seq: expect.any(Number),
    })
  })

  it('returns where the learner was, as stored', async () => {
    const member = await newCaller()
    const lessonId = await draftLesson()
    const thread = await newThread(member.id, { conversation: { agent_key: 'may', lesson_id: lessonId }, run: ended })
    await insert('agent_messages', {
      id: crypto.randomUUID(),
      conversation_id: thread.conversationId,
      member_id: member.id,
      run_id: thread.runId,
      role: 'user',
      content: textParts('Give me a hint.'),
      context: { step: 'quiz', question_id: crypto.randomUUID(), choice: 'hint' },
    })
    const read = await getLessonConversation(member.client, member.id, lessonId)
    expect(read.success && read.data.messages.at(-1)).toMatchObject({
      role: 'user',
      text: 'Give me a hint.',
      context: { step: 'quiz', choice: 'hint' },
    })
  })

  it('names the run that is still open, so a reload follows it', async () => {
    const member = await newCaller()
    const lessonId = await draftLesson()
    const thread = await newThread(member.id, {
      conversation: { agent_key: 'may', lesson_id: lessonId },
      run: { status: 'running' },
    })
    const read = await getLessonConversation(member.client, member.id, lessonId)
    expect(read.success && read.data).toMatchObject({ activeRunId: thread.runId, failed: false })
  })

  it('reports a failed last run, and not one that a later run replaced', async () => {
    const member = await newCaller()
    const lessonId = await draftLesson()
    const failedAt = { status: 'failed', error_code: 'model_error', finished_at: new Date().toISOString() }
    const thread = await newThread(member.id, {
      conversation: { agent_key: 'may', lesson_id: lessonId },
      run: failedAt,
    })
    const read = await getLessonConversation(member.client, member.id, lessonId)
    expect(read.success && read.data.failed).toBe(true)
    const next = await insert('agent_runs', {
      conversation_id: thread.conversationId,
      member_id: member.id,
      agent_key: 'may',
      definition_hash: 'h',
      status: 'completed',
      finished_at: new Date().toISOString(),
    })
    expect(next.id).toBeTruthy()
    const after = await getLessonConversation(member.client, member.id, lessonId)
    expect(after.success && after.data.failed).toBe(false)
  })

  it('shows nothing of another member’s conversation, however the id is passed', async () => {
    const [owner, other] = [await newCaller(), await newCaller()]
    const lessonId = await draftLesson()
    await newThread(owner.id, { conversation: { agent_key: 'may', lesson_id: lessonId } })
    const mine = await getLessonConversation(owner.client, owner.id, lessonId)
    expect(mine.success && mine.data.messages).toHaveLength(1)
    const theirs = await getLessonConversation(other.client, owner.id, lessonId)
    expect(theirs).toEqual({ success: true, data: { messages: [], activeRunId: null, failed: false } })
  })

  it('reads only the conversation of that lesson', async () => {
    const member = await newCaller()
    const [here, elsewhere] = [await draftLesson(), await draftLesson()]
    await newThread(member.id, { conversation: { agent_key: 'may', lesson_id: elsewhere }, text: 'elsewhere' })
    const read = await getLessonConversation(member.client, member.id, here)
    expect(read.success && read.data.messages).toEqual([])
  })

  it('refuses a lesson id that is not an id', async () => {
    const member = await newCaller()
    expect(await getLessonConversation(member.client, member.id, 'nope')).toEqual({
      success: false,
      error: 'not_found',
    })
  })
})
