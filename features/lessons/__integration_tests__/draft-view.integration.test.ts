import { describe, expect, it } from 'vitest'
import { getDraftConversation, getLessonConversation } from '@/features/companion/services/lesson-conversation'
import { getDraftView } from '@/features/lessons/services/draft-view'
import { draftLesson, insert, newCaller, service, share } from '@/tests/support/onda-db'

describe('getDraftView (E11-REQ-26)', () => {
  it('shows the author the draft with the answer key, in order', async () => {
    const author = await newCaller()
    const id = await draftLesson({ created_by: author.id, title: 'T', goal: 'G' })
    const slideId = crypto.randomUUID()
    await insert('lesson_activities', { lesson_id: id, kind: 'slides', position: 1, content: { slides: [{ id: slideId, layout: 'title', title: 'Hello' }] } })
    const quiz = (await insert('lesson_activities', { lesson_id: id, kind: 'quiz', position: 2 })).id as string
    const [a, b] = [crypto.randomUUID(), crypto.randomUUID()]
    const q = (await insert('quiz_questions', { activity_id: quiz, lesson_id: id, kind: 'single_choice', position: 1, content: { prompt: 'Q?', choices: [{ id: a, text: 'A' }, { id: b, text: 'B' }] } })).id as string
    await insert('quiz_question_keys', { question_id: q, lesson_id: id, key: { correct_choice_id: b, explanations: { [a]: 'no', [b]: 'yes' } } })
    const view = await getDraftView(author.client, author.id, id)
    expect(view).toEqual({ success: true, data: { id, version: 1, title: 'T', goal: 'G', slides: [{ id: slideId, layout: 'title', title: 'Hello' }], questions: [{ id: q, prompt: 'Q?', choices: [{ id: a, text: 'A', correct: false, explanation: 'no' }, { id: b, text: 'B', correct: true, explanation: 'yes' }] }] } })
  })

  it('holds nothing for an empty draft, and finds no draft of another member, a shared lesson or a bad id', async () => {
    const author = await newCaller()
    const other = await newCaller()
    const empty = await draftLesson({ created_by: author.id, title: null, goal: null })
    expect(await getDraftView(author.client, author.id, empty)).toMatchObject({ success: true, data: { title: '', goal: '', slides: [], questions: [] } })
    expect(await getDraftView(other.client, other.id, empty)).toEqual({ success: false, error: 'not_found' })
    const shared = await draftLesson({ created_by: author.id })
    await share(shared)
    expect(await getDraftView(author.client, author.id, shared)).toEqual({ success: false, error: 'not_found' })
    expect(await getDraftView(author.client, author.id, 'nope')).toEqual({ success: false, error: 'not_found' })
  })
})

describe('getDraftConversation (E11-REQ-20)', () => {
  it('reads the conversation of the draft with the author agent only, apart from Mây\'s conversation of the lesson', async () => {
    const author = await newCaller()
    const id = await draftLesson({ created_by: author.id })
    const make = async (agent: string, text: string) => {
      const conversation = (await insert('agent_conversations', { member_id: author.id, agent_key: agent, lesson_id: id })).id as string
      const run = (await insert('agent_runs', { conversation_id: conversation, member_id: author.id, agent_key: agent, definition_hash: 'h', status: 'completed', finished_at: new Date().toISOString() })).id as string
      await service.from('agent_messages').insert({ id: crypto.randomUUID(), conversation_id: conversation, member_id: author.id, run_id: run, role: 'user', content: [{ type: 'text', text }], context: { step: 'home' } })
    }
    await make('author', 'about the draft')
    await make('may', 'about the lesson')
    const draft = await getDraftConversation(author.client, author.id, id)
    const lesson = await getLessonConversation(author.client, author.id, id)
    expect(draft.success && draft.data.messages.map((m) => m.text)).toEqual(['about the draft'])
    expect(lesson.success && lesson.data.messages.map((m) => m.text)).toEqual(['about the lesson'])
    const none = await getDraftConversation(author.client, author.id, await draftLesson({ created_by: author.id }))
    expect(none).toEqual({ success: true, data: { messages: [], activeRunId: null, failed: false } })
  })
})
