import { z } from 'zod'
import type { AgentDefinition } from './definitions.ts'
import { pages, pagesOf, readPageOf } from './pages.ts'
import { readSkill } from './skills.ts'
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
    if (!agent.skills.includes(name)) throw new ToolError('skill_not_listed', 'No skill with that name is listed for you.')
    return { skill: name, instructions: readSkill(name, agent.skillsDir).body }
  },
})

// The lesson comes from the run's conversation. A conversation with no lesson has none to read.
const lessonOf = ({ conversation }: BodyContext) => {
  if (!conversation.lessonId) throw new ToolError('no_lesson', 'This conversation is not about a lesson.')
  return conversation.lessonId
}

// RLS decides what the member may read: a draft, a deleted lesson and a lesson of a suspended member all come back as not found.
const getLesson = defineTool({
  key: 'get_lesson',
  description: 'Read the title, the goal and the content language of the lesson.',
  level: 'read',
  schema: z.strictObject({}),
  allow: () => true,
  maxCalls: 3,
  run: async (_args, ctx) => {
    const lessonId = lessonOf(ctx)
    const [lesson] = await ctx.db((tx) => tx`select title, goal, content_language from public.lessons where id = ${lessonId}`)
    if (!lesson) throw new ToolError('not_found', 'The lesson is not available to you.')
    return lesson
  },
})

// What the video says within a minute of `position`. The Video is the one the learner is on, named by the message's context.
const WINDOW_SECONDS = 60
const NEAREST = 3
const FIRST = 5
type Passage = { start: number; text: string }

const readTranscript = defineTool({
  key: 'read_transcript',
  description: 'Read what the video says around a moment: the passages within one minute of the position, in seconds.',
  level: 'read',
  schema: z.strictObject({ position: z.number().min(0).max(1_000_000) }),
  allow: () => true,
  maxCalls: 4,
  run: async ({ position }, ctx) => {
    const lessonId = lessonOf(ctx)
    const activityId = z.uuid().safeParse(ctx.conversation.context?.activity_id)
    const questionId = z.uuid().safeParse(ctx.conversation.context?.question_id)
    if (!activityId.success && !questionId.success) throw new ToolError('no_video', 'The learner is not on a video.')
    // On a video step the context names the Video. On a quiz step it names a question, and the Video is the nearest one before that Quiz.
    const [row] = await ctx.db(async (tx) => {
      if (activityId.success) return tx`select transcript from public.lesson_activities where id = ${activityId.data} and lesson_id = ${lessonId} and kind = 'video'`
      const [question] = await tx`select a.position from public.quiz_questions q join public.lesson_activities a on a.id = q.activity_id where q.id = ${questionId.data!} and q.lesson_id = ${lessonId}`
      if (!question) return []
      const video = await tx`select transcript from public.lesson_activities where lesson_id = ${lessonId} and kind = 'video' and position < ${question.position} order by position desc limit 1`
      if (video.length === 0) throw new ToolError('no_video', 'There is no video before this question.')
      return video
    })
    if (!row) throw new ToolError('not_found', 'The video is not available to you.')
    const passages = (row.transcript ?? []) as Passage[]
    if (passages.length === 0) return { no_transcript: true }
    // A quiz has no playback position: the model asks for 0, and gets the first passages.
    if (!activityId.success && position === 0) return { passages: passages.slice(0, FIRST) }
    const near = passages.filter((p) => Math.abs(p.start - position) <= WINDOW_SECONDS)
    // Past the end, or in a gap: the passages nearest the position.
    const chosen = near.length > 0 ? near : passages.toSorted((a, b) => Math.abs(a.start - position) - Math.abs(b.start - position)).slice(0, NEAREST).sort((a, b) => a.start - b.start)
    return { passages: chosen }
  },
})

// The choices only. The key table is never read, so no part of this result says which choice is right. The learner's own latest checked answer comes with its result.
const getQuestion = defineTool({
  key: 'get_question',
  description: "Read one question of the lesson: its text, its choices, and the learner's latest checked answer when there is one.",
  level: 'read',
  schema: z.strictObject({ question_id: z.uuid() }),
  allow: () => true,
  maxCalls: 4,
  run: async ({ question_id }, ctx) => {
    const lessonId = lessonOf(ctx)
    const [question] = await ctx.db((tx) => tx`select content from public.quiz_questions where id = ${question_id} and lesson_id = ${lessonId}`)
    if (!question) throw new ToolError('not_found', 'The question is not available to you.')
    const content = question.content as { prompt: string; choices: { id: string; text: string }[] }
    const [attempt] = await ctx.db((tx) => tx`select response, is_correct from public.question_attempts where question_id = ${question_id} and member_id = ${ctx.member.id} order by created_at desc limit 1`)
    const chosen = content.choices.find((c) => c.id === (attempt?.response as { choice_id?: string } | undefined)?.choice_id)
    return { question: content.prompt, choices: content.choices.map((c) => c.text), ...(attempt ? { checked: { choice: chosen?.text ?? null, correct: attempt.is_correct } } : {}) }
  },
})

// Onda's own feature and workflow pages that the member's role may read, with no body (ADR-0025).
const listPages = defineTool({
  key: 'list_pages',
  description: "List the pages that explain how Onda works, each with a key, a title and a description. Read one with read_page.",
  level: 'read',
  schema: z.strictObject({}),
  allow: () => true,
  maxCalls: 2,
  run: async (_args, { member }) => ({ pages: pagesOf(pages(), member).map(({ key, title, description }) => ({ key, title, description })) }),
})

// Only a key that list_pages returned to this member: a path is never opened. The largest page is about 12 KB, so it needs more room than other results.
const readPage = defineTool({
  key: 'read_page',
  description: 'Read one whole page from list_pages by its key.',
  level: 'read',
  schema: z.strictObject({ page: z.string().max(100) }),
  allow: () => true,
  maxCalls: 3,
  maxResultChars: 16_000,
  run: async ({ page }, { member }) => {
    const read = readPageOf(pages(), member, page)
    if (!read.ok) throw new ToolError('not_found', 'No page with that key is listed for you.')
    return { page, content: read.content }
  },
})

export type ToolRegistry = Record<string, Tool>
export const tools: ToolRegistry = Object.fromEntries([loadSkill, getLesson, readTranscript, getQuestion, listPages, readPage].map((tool) => [tool.key, tool]))

// The agent's tools, and `load_skill` when it lists skills. The list never changes during a run.
export const toolsOf = (agent: AgentDefinition, registry: ToolRegistry = tools): Tool[] =>
  [...agent.tools, ...(agent.skills.length > 0 ? [LOAD_SKILL] : [])].map((key) => {
    const tool = registry[key]
    if (!tool) throw new Error(`agent ${agent.key} lists the unknown tool ${key}`)
    return tool
  })
