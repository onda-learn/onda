import { describe, expect, it } from 'vitest'
import { getDraftConversation, getLessonConversation } from '@/features/companion/services/lesson-conversation'
import { getDraftView } from '@/features/lessons/services/draft-view'
import type { ImageReads } from '@/features/lessons/services/draft-view'
import { lessonImageFacts } from '@/server/privileged/slide-images'
import { draftLesson, insert, newCaller, newFile, service, share } from '@/tests/support/onda-db'

// The file facts as the app reads them, with the service client of the test. No signed links here: `slide-images.integration` covers them.
const images: ImageReads = { facts: (contents) => lessonImageFacts(service, contents), urls: async () => ({}) }

describe('getDraftView (E11-REQ-26)', () => {
  it('shows the author the draft with the answer key, in order', async () => {
    const author = await newCaller()
    const id = await draftLesson({ created_by: author.id, title: 'T', goal: 'G' })
    const slideId = crypto.randomUUID()
    await insert('lesson_activities', {
      lesson_id: id,
      kind: 'slides',
      position: 1,
      title: 'The steps',
      description: 'What to say.',
      content: { slides: [{ id: slideId, layout: 'title', title: 'Hello' }] },
    })
    const quiz = (await insert('lesson_activities', { lesson_id: id, kind: 'quiz', position: 2 })).id as string
    const [a, b] = [crypto.randomUUID(), crypto.randomUUID()]
    const q = (
      await insert('quiz_questions', {
        activity_id: quiz,
        lesson_id: id,
        kind: 'single_choice',
        position: 1,
        content: {
          prompt: 'Q?',
          choices: [
            { id: a, text: 'A' },
            { id: b, text: 'B' },
          ],
        },
      })
    ).id as string
    await insert('quiz_question_keys', {
      question_id: q,
      lesson_id: id,
      key: { correct_choice_id: b, explanations: { [a]: 'no', [b]: 'yes' } },
    })
    // Cards are inserted out of order: the view orders cards by position and notes by age, which the database stamps.
    const [first, second, early, late] = [1, 2, 3, 4].map(() => crypto.randomUUID())
    await insert('lesson_flashcards', { id: second, lesson_id: id, position: 2, front: 'F2', back: 'B2' })
    await insert('lesson_flashcards', { id: first, lesson_id: id, position: 1, front: 'F1', back: 'B1' })
    const note = (noteId: string | undefined, text: string) =>
      insert('lesson_sources', { id: noteId, lesson_id: id, kind: 'note', content: { text } })
    await note(early, 'First note')
    await note(late, 'Second note')
    // One statement gives both the same time, so the id decides. The larger id goes in first.
    const [low, high] = [crypto.randomUUID(), crypto.randomUUID()].sort()
    const tied = await service
      .from('lesson_sources')
      .insert([high!, low!].map((noteId) => ({ id: noteId, lesson_id: id, kind: 'note', content: { text: noteId } })))
    expect(tied.error).toBeNull()
    const view = await getDraftView(author.client, author.id, id, images)
    expect(view).toEqual({
      success: true,
      data: {
        id,
        version: 1,
        updates: null,
        title: 'T',
        goal: 'G',
        slides: [{ id: slideId, layout: 'title', title: 'Hello' }],
        labels: {
          slides: { title: 'The steps', description: 'What to say.', optional: false },
          quiz: { title: '', description: '', optional: false },
        },
        questions: [
          {
            id: q,
            prompt: 'Q?',
            choices: [
              { id: a, text: 'A', correct: false, explanation: 'no' },
              { id: b, text: 'B', correct: true, explanation: 'yes' },
            ],
          },
        ],
        questionsShown: 1,
        flashcards: [
          { id: first, front: 'F1', back: 'B1' },
          { id: second, front: 'F2', back: 'B2' },
        ],
        notes: [
          { id: early, text: 'First note' },
          { id: late, text: 'Second note' },
          { id: low, text: low },
          { id: high, text: high },
        ],
        references: [],
        unmet: [],
        imageUrls: {},
      },
    })
  })

  it('says how many questions the quiz asks', async () => {
    const author = await newCaller()
    const id = await draftLesson({ created_by: author.id })
    await insert('lesson_activities', { lesson_id: id, kind: 'quiz', position: 1, content: { questions_shown: 3 } })
    expect(await getDraftView(author.client, author.id, id, images)).toMatchObject({ data: { questionsShown: 3 } })
  })

  // E11-REQ-35
  it('names what the saved draft still lacks, once for each rule', async () => {
    const author = await newCaller()
    const empty = await draftLesson({ created_by: author.id, title: null, goal: null })
    const rules = async (id: string) => {
      const view = await getDraftView(author.client, author.id, id, images)
      return view.success ? view.data.unmet.toSorted() : view
    }
    expect(await rules(empty)).toEqual(['lesson_goal', 'lesson_has_quiz', 'lesson_has_video_or_slides', 'lesson_title'])

    const noQuiz = await draftLesson({ created_by: author.id })
    await insert('lesson_activities', {
      lesson_id: noQuiz,
      kind: 'slides',
      position: 1,
      content: { slides: [{ id: crypto.randomUUID(), layout: 'title', title: 'Hello' }] },
    })
    expect(await rules(noQuiz)).toEqual(['lesson_has_quiz'])

    // A quiz whose question has one choice, no correct choice and no explanations.
    const weak = await draftLesson({ created_by: author.id })
    await insert('lesson_activities', {
      lesson_id: weak,
      kind: 'slides',
      position: 1,
      content: { slides: [{ id: crypto.randomUUID(), layout: 'title', title: 'Hello' }] },
    })
    const quiz = (await insert('lesson_activities', { lesson_id: weak, kind: 'quiz', position: 2 })).id as string
    const a = crypto.randomUUID()
    const q = (
      await insert('quiz_questions', {
        activity_id: quiz,
        lesson_id: weak,
        kind: 'single_choice',
        position: 1,
        content: { prompt: 'Q?', choices: [{ id: a, text: 'A' }] },
      })
    ).id as string
    await insert('quiz_question_keys', {
      question_id: q,
      lesson_id: weak,
      key: { correct_choice_id: crypto.randomUUID(), explanations: {} },
    })
    expect(await rules(weak)).toEqual(['question_choice_explanations', 'question_one_correct', 'question_two_choices'])
  })

  it('names an image that is not a verified slide image, and not one that is', async () => {
    const author = await newCaller()
    const slideWith = async (fileId: string) => {
      const id = await draftLesson({ created_by: author.id })
      await insert('lesson_activities', {
        lesson_id: id,
        kind: 'slides',
        position: 1,
        content: { slides: [{ id: crypto.randomUUID(), layout: 'image', image: { file_id: fileId, alt: 'Alt' } }] },
      })
      const view = await getDraftView(author.client, author.id, id, images)
      return view.success ? view.data.unmet : view
    }
    expect(await slideWith(await newFile('video'))).toContain('slide_image')
    expect(await slideWith(crypto.randomUUID())).toContain('slide_image')
    const good = (
      await insert('files', {
        purpose: 'slide_image',
        filename: 'a.png',
        media_type: 'image/png',
        size_bytes: 10,
        status: 'verified',
        verified_at: new Date().toISOString(),
      })
    ).id as string
    expect(await slideWith(good)).not.toContain('slide_image')
  })

  it('holds nothing for an empty draft, and finds no draft of another member, a shared lesson or a bad id', async () => {
    const author = await newCaller()
    const other = await newCaller()
    const empty = await draftLesson({ created_by: author.id, title: null, goal: null })
    expect(await getDraftView(author.client, author.id, empty, images)).toMatchObject({
      success: true,
      data: { title: '', goal: '', slides: [], questions: [] },
    })
    expect(await getDraftView(other.client, other.id, empty, images)).toEqual({ success: false, error: 'not_found' })
    const shared = await draftLesson({ created_by: author.id })
    await share(shared)
    expect(await getDraftView(author.client, author.id, shared, images)).toEqual({ success: false, error: 'not_found' })
    expect(await getDraftView(author.client, author.id, 'nope', images)).toEqual({ success: false, error: 'not_found' })
  })
})

describe('getDraftConversation (E11-REQ-20)', () => {
  it("reads the conversation of the draft with the author agent only, apart from Mây's conversation of the lesson", async () => {
    const author = await newCaller()
    const id = await draftLesson({ created_by: author.id })
    const make = async (agent: string, text: string) => {
      const conversation = (
        await insert('agent_conversations', { member_id: author.id, agent_key: agent, lesson_id: id })
      ).id as string
      const run = (
        await insert('agent_runs', {
          conversation_id: conversation,
          member_id: author.id,
          agent_key: agent,
          definition_hash: 'h',
          status: 'completed',
          finished_at: new Date().toISOString(),
        })
      ).id as string
      await service.from('agent_messages').insert({
        id: crypto.randomUUID(),
        conversation_id: conversation,
        member_id: author.id,
        run_id: run,
        role: 'user',
        content: [{ type: 'text', text }],
        context: { step: 'home' },
      })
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

describe('an optional activity', () => {
  it('is read with its part, and one activity must stay required', async () => {
    const author = await newCaller()
    const id = await draftLesson({ created_by: author.id })
    const content = { slides: [{ id: crypto.randomUUID(), layout: 'title', title: 'Hello' }] }
    await insert('lesson_activities', { lesson_id: id, kind: 'slides', position: 1, content, is_optional: true })
    await insert('lesson_activities', { lesson_id: id, kind: 'quiz', position: 2, is_optional: true })
    const view = await getDraftView(author.client, author.id, id, images)
    expect(view).toMatchObject({ data: { labels: { slides: { optional: true }, quiz: { optional: true } } } })
    expect(view.success && view.data.unmet).toContain('lesson_has_required')
  })
})
