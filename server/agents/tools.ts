import { z } from 'zod'
import type { AgentDefinition } from './definitions.ts'
import { slideText } from '../lessons/build-passages.ts'
import { slidesContentSchema } from '../lessons/lesson-content.ts'
import { searchLessonsAs } from '../lessons/search-lessons.ts'
import { dayBounds } from '../review/local-day.ts'
import { organizationTimeZone } from '../settings/time-zone.ts'
import { learnerPath } from './learner-path.ts'
import type { Db } from './member-sql.ts'
import { pages, pagesOf, readPageOf } from './pages.ts'
import { readSkill } from './skills.ts'
import { findDeclined } from './term-check.ts'
import { draftTools } from './draft-tools.ts'
import { defineTool, ToolError, type BodyContext, type Tool } from './tool.ts'

// Every tool of every agent. An agent lists the keys it may use.
export const LOAD_SKILL = 'load_skill'

// Returns the body of one skill the agent lists. The body enters the conversation as this tool's result (ADR-0024 decision 11).
const loadSkill = defineTool({
  key: LOAD_SKILL,
  description: 'Load one skill by name. Its instructions come back as the result. Use a name from the skill list.',
  level: 'read',
  schema: z.strictObject({ name: z.string().max(64) }),
  allow: () => true,
  run: async ({ name }, { agent }) => {
    if (!agent.skills.includes(name))
      throw new ToolError('skill_not_listed', 'No skill with that name is listed for you.')
    return { skill: name, instructions: readSkill(name, agent.skillsDir).body }
  },
})

// The lesson comes from the run's conversation. A conversation with no lesson has none to read.
const lessonOf = ({ conversation }: BodyContext) => {
  if (!conversation.lessonId) throw new ToolError('no_lesson', 'This conversation is not about a lesson.')
  return conversation.lessonId
}

// The lesson's references in the order that numbers them. The kind filter is required: an author or an admin can read
// their notes under RLS too, and a note never reaches a learner's answer (ADR-0051).
const referencesOf = (tx: Db, lessonId: string) =>
  tx<{ id: string; title: string }[]>`
    select id, content->>'title' as title from public.lesson_sources where lesson_id = ${lessonId} and kind = 'reference' order by content->'position', created_at, id`

// RLS decides what the member may read: another member's draft, a deleted lesson and a lesson of a suspended member all come back as not found.
const getLesson = defineTool({
  key: 'get_lesson',
  description:
    "Read the lesson's title, goal and content language, and every part it has, in order: its number `n`, its kind, whether it has text to read, and its title and description when it has them. A kind that `parts` does not list is not in the lesson. To read a part, pass its `n` as `part` to read_transcript for a video or to read_slides for slides. `references`, when there are any, lists the background texts the author added, each with its number `n` and title: read one with read_reference.",
  level: 'read',
  schema: z.strictObject({}),
  allow: () => true,
  maxCalls: 3,
  run: async (_args, ctx) => {
    const lessonId = lessonOf(ctx)
    return ctx.db(async (tx) => {
      const [lesson] = await tx`select title, goal, content_language from public.lessons where id = ${lessonId}`
      if (!lesson) throw new ToolError('not_found', 'The lesson is not available to you.')
      const [parts, references] = await Promise.all([
        tx`select position, kind, title, description, content, coalesce(jsonb_array_length(transcript), 0) > 0 as spoken from public.lesson_activities where lesson_id = ${lessonId} order by position`,
        referencesOf(tx, lessonId),
      ])
      return {
        ...lesson,
        ...(references.length === 0 ? {} : { references: references.map(({ title }, i) => ({ n: i + 1, title })) }),
        parts: parts.map(({ position, kind, title, description, content, spoken }) => ({
          n: position,
          kind,
          ...(title === null ? {} : { title }),
          ...(description === null ? {} : { description }),
          ...(kind === 'quiz'
            ? {}
            : { has_text: kind === 'video' ? spoken : slidesContentSchema.safeParse(content).success }),
        })),
      }
    })
  },
})

// What the video says within a minute of `position`. The Video is the one the learner is on, named by the message's context.
const part = z.number().int().min(1).max(1000).optional().describe('The number of a part, from get_lesson.')
const WINDOW_SECONDS = 60
const NEAREST = 3
const FIRST = 5
const PAGE_CHARS = 14_000
type Passage = { start: number; text: string }

// The passages from `position` on that fit one result, and where the next page starts when some are left.
function pageOf(passages: Passage[], position: number) {
  const rest = passages.filter((p) => p.start >= position)
  let size = 0
  const over = rest.findIndex((p, i) => (size += JSON.stringify(p).length + 1) > PAGE_CHARS && i > 0)
  return over < 0 ? { passages: rest } : { passages: rest.slice(0, over), next_position: rest[over]!.start }
}

const readTranscript = defineTool({
  key: 'read_transcript',
  description:
    'Read what the video says. On a video or a quiz: the passages within one minute of the position, in seconds. At the summary, or for a `part` you name: everything from the position on, so ask for 0. When the result has `next_position`, call again with it to read the rest.',
  level: 'read',
  schema: z.strictObject({ position: z.number().min(0).max(1_000_000), part }),
  allow: () => true,
  maxCalls: 4,
  maxResultChars: 16_000,
  run: async ({ position, part: named }, ctx) => {
    const lessonId = lessonOf(ctx)
    if (named !== undefined) {
      const [video] = await ctx.db(
        (tx) =>
          tx`select transcript from public.lesson_activities where lesson_id = ${lessonId} and position = ${named} and kind = 'video'`,
      )
      if (!video) throw new ToolError('no_video', 'That part is not a video. Call get_lesson to see the parts.')
      const all = (video.transcript ?? []) as Passage[]
      if (all.length === 0) return { no_transcript: true }
      return pageOf(all, Math.min(position, all.at(-1)!.start))
    }
    const activityId = z.uuid().safeParse(ctx.conversation.context?.activity_id)
    const questionId = z.uuid().safeParse(ctx.conversation.context?.question_id)
    const atSummary = ctx.conversation.context?.step === 'summary'
    if (!activityId.success && !questionId.success && !atSummary)
      throw new ToolError('no_video', 'The learner is not on a video. For slides, call read_slides.')
    // On a video step the context names the Video. On a quiz step it names a question, and the Video is the nearest one before that Quiz.
    // The summary names neither, and the Video is the last one of the lesson.
    const [row] = await ctx.db(async (tx) => {
      if (activityId.success)
        return tx`select transcript from public.lesson_activities where id = ${activityId.data} and lesson_id = ${lessonId} and kind = 'video'`
      if (!questionId.success) {
        const last =
          await tx`select transcript from public.lesson_activities where lesson_id = ${lessonId} and kind = 'video' order by position desc limit 1`
        if (last.length === 0)
          throw new ToolError('no_video', 'This lesson has no video. Call get_lesson to see its parts.')
        return last
      }
      const [question] =
        await tx`select a.position from public.quiz_questions q join public.lesson_activities a on a.id = q.activity_id where q.id = ${questionId.data} and q.lesson_id = ${lessonId}`
      if (!question) return []
      const video =
        await tx`select transcript from public.lesson_activities where lesson_id = ${lessonId} and kind = 'video' and position < ${question.position} order by position desc limit 1`
      if (video.length === 0)
        throw new ToolError(
          'no_video',
          'There is no video before this question. Call get_lesson to see the parts of the lesson.',
        )
      return video
    })
    if (!row) throw new ToolError('not_found', 'The video is not available to you.')
    const passages = (row.transcript ?? []) as Passage[]
    if (passages.length === 0) return { no_transcript: true }
    // At the summary the whole Video is behind the learner, so one call reads all of it.
    if (!activityId.success && !questionId.success && position <= passages.at(-1)!.start)
      return pageOf(passages, position)
    // A quiz has no playback position: the model asks for 0, and gets the first passages.
    if (!activityId.success && position === 0) return { passages: passages.slice(0, FIRST) }
    const near = passages.filter((p) => Math.abs(p.start - position) <= WINDOW_SECONDS)
    // Past the end, or in a gap: the passages nearest the position.
    const chosen =
      near.length > 0
        ? near
        : passages
            .toSorted((a, b) => Math.abs(a.start - position) - Math.abs(b.start - position))
            .slice(0, NEAREST)
            .sort((a, b) => a.start - b.start)
    return { passages: chosen }
  },
})

// The slides of the Slides step the learner is on, as text, or of every Slides step when the context names none.
// RLS decides what the member may read, so a draft or a lesson that is not theirs comes back as not found.
const readSlides = defineTool({
  key: 'read_slides',
  description:
    "Read the text of the lesson's slides, in order, each with its number. `current` is the number of the slide the learner is on. Name a `part` to read the slides of that part only.",
  level: 'read',
  schema: z.strictObject({ part }),
  allow: () => true,
  maxCalls: 3,
  maxResultChars: 16_000,
  run: async ({ part: named }, ctx) => {
    const lessonId = lessonOf(ctx)
    const activityId = z.uuid().safeParse(ctx.conversation.context?.activity_id)
    const decks = await ctx.db((tx) =>
      named !== undefined
        ? tx`select content, id from public.lesson_activities where lesson_id = ${lessonId} and position = ${named} and kind = 'slides'`
        : activityId.success
          ? tx`select content, id from public.lesson_activities where id = ${activityId.data} and lesson_id = ${lessonId} and kind = 'slides'`
          : tx`select content from public.lesson_activities where lesson_id = ${lessonId} and kind = 'slides' order by position`,
    )
    const slides = decks.flatMap((d) => {
      const parsed = slidesContentSchema.safeParse(d.content)
      return parsed.success ? parsed.data.slides : []
    })
    if (slides.length === 0)
      throw new ToolError(
        'not_found',
        'There are no slides to read here. Call get_lesson to see the parts of the lesson.',
      )
    const position = z.number().int().positive().safeParse(ctx.conversation.context?.position)
    return {
      // The learner's place counts only in the slides they are on.
      ...(activityId.success && decks[0]!.id === activityId.data && position.success ? { current: position.data } : {}),
      slides: slides.map((s, i) => ({ n: i + 1, text: slideText(s) })),
    }
  },
})

// Cuts a text into pages whose JSON form fits one result: after a line break, else after a space, in the second half of
// the page, so no page is short. The pages joined are the text.
function textPages(text: string): string[] {
  const out: string[] = []
  let rest = text
  while (JSON.stringify(rest).length > PAGE_CHARS) {
    let end = PAGE_CHARS
    while (JSON.stringify(rest.slice(0, end)).length > PAGE_CHARS) end = Math.floor(end * 0.95)
    const head = rest.slice(0, end)
    const at = [head.lastIndexOf('\n'), head.lastIndexOf(' ')].find((i) => i >= end / 2)
    // A hard cut never splits a character of two code units: the database refuses half of one.
    const cut = at === undefined ? end - (/[\uD800-\uDBFF]$/.test(head) ? 1 : 0) : at + 1
    out.push(rest.slice(0, cut))
    rest = rest.slice(cut)
  }
  return [...out, rest]
}

const readReference = defineTool({
  key: 'read_reference',
  description:
    'Read one reference of the lesson by its number `n` from get_lesson: background text the author added, which the learner cannot open. A long text comes in pages: when the result has `next_page`, call again with it as `page`.',
  level: 'read',
  schema: z.strictObject({ n: z.number().int().min(1).max(1000), page: z.number().int().min(1).max(1000).optional() }),
  allow: () => true,
  // The longest text is 5 pages: each holds at least half a page.
  maxCalls: 5,
  maxResultChars: 16_000,
  run: async ({ n, page = 1 }, ctx) => {
    const lessonId = lessonOf(ctx)
    const found = await ctx.db(async (tx) => {
      const reference = (await referencesOf(tx, lessonId))[n - 1]
      if (!reference) return null
      const [row] =
        await tx`select content->>'text' as text from public.lesson_sources where id = ${reference.id} and kind = 'reference'`
      return row ? { title: reference.title, text: row.text as string } : null
    })
    if (!found)
      throw new ToolError(
        'not_found',
        'There is no reference with that number. Call get_lesson to see the references of the lesson.',
      )
    const all = textPages(found.text)
    if (page > all.length)
      throw new ToolError(
        'not_found',
        `That reference has ${all.length} page(s). Ask for a page from 1 to ${all.length}.`,
      )
    return { title: found.title, text: all[page - 1], ...(page < all.length ? { next_page: page + 1 } : {}) }
  },
})

// The choices only. The key table is never read, so no part of this result says which choice is right. The learner's own latest checked answer comes with its result.
const getQuestion = defineTool({
  key: 'get_question',
  description:
    "Read one question of the lesson: its text, its choices, and the learner's latest checked answer when there is one. The learner may see the choices in another order, so name a choice by its text, never by letter or position.",
  level: 'read',
  schema: z.strictObject({ question_id: z.uuid() }),
  allow: () => true,
  maxCalls: 4,
  run: async ({ question_id }, ctx) => {
    const lessonId = lessonOf(ctx)
    const [question] = await ctx.db(
      (tx) => tx`select content from public.quiz_questions where id = ${question_id} and lesson_id = ${lessonId}`,
    )
    if (!question) throw new ToolError('not_found', 'The question is not available to you.')
    const content = question.content as { prompt: string; choices: { id: string; text: string }[] }
    const [attempt] = await ctx.db(
      (tx) =>
        tx`select response, is_correct from public.question_attempts where question_id = ${question_id} and member_id = ${ctx.member.id} order by created_at desc limit 1`,
    )
    const chosen = content.choices.find(
      (c) => c.id === (attempt?.response as { choice_id?: string } | undefined)?.choice_id,
    )
    return {
      question: content.prompt,
      choices: content.choices.map((c) => c.text),
      ...(attempt ? { checked: { choice: chosen?.text ?? null, correct: attempt.is_correct } } : {}),
    }
  },
})

// Onda's own feature and workflow pages that the member's role may read, with no body (ADR-0025).
const listPages = defineTool({
  key: 'list_pages',
  description:
    'List the pages that explain how Onda works, each with a key, a title and a description. Read one with read_page.',
  level: 'read',
  schema: z.strictObject({}),
  allow: () => true,
  maxCalls: 2,
  run: async (_args, { member }) => ({
    pages: pagesOf(pages(), member).map(({ key, title, description }) => ({ key, title, description })),
  }),
})

// Only a key that list_pages returned to this member: a path is never opened. The largest page is about 16 KB, so it needs more room than other results.
const readPage = defineTool({
  key: 'read_page',
  description: 'Read one whole page from list_pages by its key.',
  level: 'read',
  schema: z.strictObject({ page: z.string().max(100) }),
  allow: () => true,
  maxCalls: 3,
  maxResultChars: 18_000,
  run: async ({ page }, { member }) => {
    const read = readPageOf(pages(), member, page)
    if (!read.ok) throw new ToolError('not_found', 'No page with that key is listed for you.')
    return { page, content: read.content }
  },
})

// A piece of lesson text as the model sees it. `ref` is the piece's id: the model passes it back, and RLS decides whether it is readable.
type PieceRow = { id: string; title: string; kind: string; start_seconds: string | null; text: string }
const piece = (r: PieceRow) => ({
  ref: r.id,
  lesson: r.title,
  kind: r.kind,
  ...(r.start_seconds === null ? {} : { start: Number(r.start_seconds) }),
  text: r.text,
})

// At most 5 pieces of up to 2,000 characters each, so a result may reach 12,000 characters.
const searchLessonsTool = defineTool({
  key: 'search_lessons',
  description:
    "Find the pieces of the learner's lessons that fit a question. Each piece has its lesson title, its kind, where it starts in a video and a ref for read_lesson_part.",
  level: 'read',
  schema: z.strictObject({ question: z.string().trim().min(1).max(500) }),
  allow: () => true,
  maxCalls: 3,
  maxResultChars: 12_000,
  run: async ({ question }, ctx) => {
    const found = await searchLessonsAs(ctx.db, question, { limit: 5 })
    if (!found.ok) return { unavailable: true }
    if (found.hits.length === 0) return { pieces: [] }
    const rows = await ctx.db(
      (tx) =>
        tx<
          PieceRow[]
        >`select p.id, l.title, p.kind, p.start_seconds, p.text from public.lesson_passages p join public.lessons l on l.id = p.lesson_id where p.id in ${tx(found.hits.map((h) => h.id))} and l.status = 'published'`,
    )
    const byId = new Map(rows.map((r) => [r.id, r]))
    return { pieces: found.hits.flatMap((h) => (byId.has(h.id) ? [piece(byId.get(h.id)!)] : [])) }
  },
})

// The piece and the one before and after it in the same lesson, in order. RLS hides the pieces of a draft or a deleted lesson, so they are not found.
const readLessonPart = defineTool({
  key: 'read_lesson_part',
  description:
    'Read one piece from search_lessons by its ref, with the piece before it and the piece after it in the same lesson.',
  level: 'read',
  schema: z.strictObject({ ref: z.string().max(64) }),
  allow: () => true,
  maxCalls: 4,
  run: async ({ ref }, ctx) => {
    if (!z.uuid().safeParse(ref).success) throw new ToolError('not_found', 'No such piece is available to you.')
    const rows = await ctx.db(
      (tx) => tx<PieceRow[]>`
        with at as (select lesson_id, position from public.lesson_passages where id = ${ref})
        select p.id, l.title, p.kind, p.start_seconds, p.text from public.lesson_passages p join at on at.lesson_id = p.lesson_id join public.lessons l on l.id = p.lesson_id
        where p.position between at.position - 1 and at.position + 1 and l.status = 'published' order by p.position`,
    )
    if (rows.length === 0) throw new ToolError('not_found', 'No such piece is available to you.')
    return { pieces: rows.map(piece) }
  },
})

// Who the member is. The row is the member's own: RLS shows no other. The nickname is absent when there is none.
const getLearner = defineTool({
  key: 'get_learner',
  description: "Read the learner's display name, nickname and interface language.",
  level: 'read',
  schema: z.strictObject({}),
  allow: () => true,
  maxCalls: 2,
  run: async (_args, ctx) => {
    const [row] = await ctx.db(
      (tx) => tx`select display_name, nickname, locale from public.members where id = ${ctx.member.id}`,
    )
    if (!row) throw new ToolError('not_found', 'The learner is not available.')
    return { display_name: row.display_name, ...(row.nickname ? { nickname: row.nickname } : {}), language: row.locale }
  },
})

// The member's own records, read as the member. A lesson or a question RLS hides gets no title, so the result leaves it out.
// ponytail: stars of a removed lesson are not counted, because its activity count is hidden from the member. Add a privileged count if that matters.
const getLearningPath = defineTool({
  key: 'get_learning_path',
  description:
    "Read the learner's path: the lessons they finished with the day of each, the questions they last answered wrong with their lesson, whether a daily review waits today, their stars and their streak.",
  level: 'read',
  schema: z.strictObject({}),
  allow: () => true,
  maxCalls: 2,
  run: async (_args, ctx) => {
    const me = ctx.member.id
    const timeZone = organizationTimeZone()
    const now = new Date()
    const day = dayBounds(now, timeZone)
    return ctx.db(async (tx) => {
      const [progress, answers, ratings] = await Promise.all([
        tx`select lesson_id, activity_id, created_at from public.activity_progress where member_id = ${me}`,
        tx`select question_id, lesson_id, is_correct, created_at from public.question_attempts where member_id = ${me}`,
        tx`select created_at, ends_review from public.review_ratings where member_id = ${me}`,
      ])
      const lessonIds = [...new Set([...progress, ...answers].map((r) => r.lesson_id as string))]
      const questionIds = [...new Set(answers.map((r) => r.question_id as string))]
      const lessons =
        lessonIds.length === 0
          ? []
          : await tx`select id, title from public.lessons where id in ${tx(lessonIds)} and status = 'published'`
      // Required steps only, and RLS hides a retired one. A completion of a step not read here does not count toward its lesson.
      const steps =
        lessonIds.length === 0
          ? []
          : await tx`select id, lesson_id from public.lesson_activities where lesson_id in ${tx(lessonIds)} and not is_optional`
      const live = new Set(steps.map((r) => r.id as string))
      const activityCounts: Record<string, number> = {}
      for (const r of steps) activityCounts[r.lesson_id] = (activityCounts[r.lesson_id] ?? 0) + 1
      const questions =
        questionIds.length === 0
          ? []
          : await tx`select id, content->>'prompt' as prompt from public.quiz_questions where id in ${tx(questionIds)}`
      const [due] =
        await tx`select 1 as waits from public.review_session(${now.toISOString()}, ${day.start.toISOString()}, ${day.end.toISOString()}) limit 1`
      return learnerPath({
        completions: progress.map((r) => ({
          lessonId: r.lesson_id,
          activityId: r.activity_id,
          at: new Date(r.created_at).toISOString(),
          ...(!live.has(r.activity_id) && { extra: true as const }),
        })),
        attempts: answers.map((r) => ({
          questionId: r.question_id,
          lessonId: r.lesson_id,
          isCorrect: r.is_correct,
          at: new Date(r.created_at).toISOString(),
        })),
        ratings: ratings.map((r) => ({ at: new Date(r.created_at).toISOString(), endsReview: r.ends_review })),
        activityCounts,
        lessonTitles: Object.fromEntries(lessons.map((r) => [r.id, r.title])),
        questionPrompts: Object.fromEntries(questions.map((r) => [r.id, r.prompt])),
        reviewWaits: due !== undefined,
        timeZone,
        now: now.toISOString(),
      })
    })
  },
})

// A memory is written as the member: RLS keeps it to the member's own rows. The term check runs here, and a run that got a fixed reply never reaches a tool.
// The database refuses a 41st live memory (companion_memories_live_limit).
const remember = defineTool({
  key: 'remember',
  description:
    'Remember one lasting thing the learner said about their work, goals or how they learn, in at most 300 characters. With the id of an existing memory, replace its text instead.',
  level: 'write',
  schema: z.strictObject({ text: z.string().trim().min(1).max(300), id: z.uuid().optional() }),
  allow: () => true,
  maxCalls: 5,
  run: async ({ text, id }, ctx) => {
    if (findDeclined(text)) throw new ToolError('sensitive_topic', 'This cannot be remembered.')
    try {
      const [row] = await ctx.db((tx) =>
        id
          ? tx`update public.companion_memories set body = ${text} where id = ${id} and member_id = ${ctx.member.id} and not is_deleted returning id`
          : tx`insert into public.companion_memories (id, member_id, body) values (gen_random_uuid(), ${ctx.member.id}, ${text}) returning id`,
      )
      if (!row) throw new ToolError('not_found', 'No such memory.')
      return { id: row.id }
    } catch (error) {
      if ((error as { constraint_name?: string }).constraint_name === 'companion_memories_live_limit')
        throw new ToolError(
          'memory_limit',
          'The learner has 40 memories. Replace an older one: call remember again with its id.',
        )
      throw error
    }
  },
})

// Soft delete of one of the member's own memories (ADR-0017). A removed or foreign id is not found.
const forget = defineTool({
  key: 'forget',
  description: 'Forget one memory by its id, when the learner asks.',
  level: 'write',
  schema: z.strictObject({ id: z.uuid() }),
  allow: () => true,
  maxCalls: 5,
  run: async ({ id }, ctx) => {
    const rows = await ctx.db(
      (tx) =>
        tx`update public.companion_memories set is_deleted = true, deleted_at = now(), deleted_by = ${ctx.member.id} where id = ${id} and member_id = ${ctx.member.id} and not is_deleted returning id`,
    )
    if (rows.length === 0) throw new ToolError('not_found', 'No such memory.')
    return { forgotten: true }
  },
})

// One journal entry in full, as the member. A deleted, foreign or missing day is not found: RLS keeps other members' rows out, and a removed entry is filtered here.
const readJournal = defineTool({
  key: 'read_journal',
  description:
    'Read one journal entry in full by its day, as `YYYY-MM-DD`, when the title of an older entry matches what the learner asks about.',
  level: 'read',
  schema: z.strictObject({ day: z.iso.date() }),
  allow: () => true,
  maxCalls: 3,
  run: async ({ day }, ctx) => {
    const [row] = await ctx.db(
      (tx) =>
        tx`select title, body from public.companion_journal_entries where member_id = ${ctx.member.id} and day = ${day} and not is_deleted`,
    )
    if (!row) throw new ToolError('not_found', 'No journal entry for that day.')
    return { day, title: row.title, body: row.body }
  },
})

export type ToolRegistry = Record<string, Tool>
export const tools: ToolRegistry = Object.fromEntries(
  [
    loadSkill,
    getLesson,
    readTranscript,
    readSlides,
    readReference,
    getQuestion,
    listPages,
    readPage,
    searchLessonsTool,
    readLessonPart,
    getLearner,
    getLearningPath,
    remember,
    forget,
    readJournal,
    ...draftTools,
  ].map((tool) => [tool.key, tool]),
)

// The agent's tools, and `load_skill` when it lists skills. The list never changes during a run.
export const toolsOf = (agent: AgentDefinition, registry: ToolRegistry = tools): Tool[] =>
  [...agent.tools, ...(agent.skills.length > 0 ? [LOAD_SKILL] : [])].map((key) => {
    const tool = registry[key]
    if (!tool) throw new Error(`agent ${agent.key} lists the unknown tool ${key}`)
    return tool
  })
