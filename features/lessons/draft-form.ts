import type { DraftLabel, DraftView } from '@/features/lessons/services/draft-view'
import type { Slide } from '@/server/lessons/lesson-content'
import { prepareDraft, type ActivityLabel, type DraftParts } from '@/server/lessons/save-draft'

// What the author edits by hand (E11-REQ-30, 31): the draft as plain values. Text fields hold '' for "nothing", and
// `toParts` drops an optional field that is blank, because the server refuses a blank value.
export type EditQuestion = {
  id: string
  prompt: string
  choices: { id: string; text: string; explanation: string }[]
  correctIndex: number
}
// What the Slides part and the Quiz part are called.
export type EditLabels = { slides: DraftLabel; quiz: DraftLabel }
export type EditDraft = {
  title: string
  goal: string
  slides: Slide[]
  questions: EditQuestion[]
  questionsShown: number
  labels: EditLabels
}
export type Layout = Slide['layout']

export const LAYOUTS: Layout[] = ['title', 'points', 'steps', 'comparison', 'quote', 'image']
export const MAX_SLIDES = 10
export const MAX_CHOICES = 4
export const MIN_CHOICES = 2

const toLabel = (label: DraftLabel | null): DraftLabel => ({
  ...(label ?? { title: '', description: '', optional: false }),
})

export const toEdit = (view: DraftView): EditDraft => ({
  title: view.title,
  goal: view.goal,
  slides: view.slides,
  questionsShown: view.questionsShown,
  labels: { slides: toLabel(view.labels.slides), quiz: toLabel(view.labels.quiz) },
  questions: view.questions.map((q) => ({
    id: q.id,
    prompt: q.prompt,
    choices: q.choices.map(({ id, text, explanation }) => ({ id, text, explanation })),
    correctIndex: Math.max(
      0,
      q.choices.findIndex((c) => c.correct),
    ),
  })),
})

const blank = (): Record<Layout, () => Record<string, unknown>> => ({
  title: () => ({ title: '' }),
  points: () => ({ title: '', points: [''] }),
  steps: () => ({ title: '', steps: ['', ''] }),
  comparison: () => ({ left: { label: '', points: [''] }, right: { label: '', points: [''] } }),
  quote: () => ({ quote: '' }),
  // An image slide is valid only with an image: the upload adds it.
  image: () => ({}),
})

export const newSlide = (layout: Layout): Slide => ({ id: crypto.randomUUID(), layout, ...blank()[layout]() }) as Slide
export const newQuestion = (): EditQuestion => ({
  id: crypto.randomUUID(),
  prompt: '',
  choices: [0, 1].map(() => ({ id: crypto.randomUUID(), text: '', explanation: '' })),
  correctIndex: 0,
})

// The optional text of each layout. A blank one is left out when saving.
const optional: Record<Layout, string[]> = {
  title: ['subtitle'],
  points: [],
  steps: [],
  comparison: ['title'],
  quote: ['attribution'],
  image: ['title', 'caption'],
}

function cleanSlide(slide: Slide): Record<string, unknown> {
  const out: Record<string, unknown> = { ...slide }
  for (const key of optional[slide.layout])
    if (typeof out[key] === 'string' && (out[key] as string).trim() === '') delete out[key]
  // Always explicit, so the server never "keeps" a picture the author removed.
  out.image = slide.image ?? null
  return out
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
// A blank optional field and an absent one are the same slide.
const sameSlides = (a: Slide[], b: Slide[]) => same(a.map(cleanSlide), b.map(cleanSlide))

// The fields of one label that changed; a blank one is cleared.
function labelChange(edit: DraftLabel, was: DraftLabel): ActivityLabel | null {
  const value = (s: string) => (s.trim() === '' ? null : s)
  const changed = (['title', 'description'] as const).flatMap((key) =>
    value(edit[key]) === value(was[key]) ? [] : [[key, value(edit[key])] as const],
  )
  const out: ActivityLabel = {
    ...Object.fromEntries(changed),
    ...(edit.optional === was.optional ? {} : { optional: edit.optional }),
  }
  return Object.keys(out).length > 0 ? out : null
}

// Only what differs from `base` is sent: a part the author left alone is never overwritten.
export function toParts(edit: EditDraft, base: DraftView): DraftParts {
  const was = toEdit(base)
  const basics = {
    ...(edit.title !== was.title ? { title: edit.title } : {}),
    ...(edit.goal !== was.goal ? { goal: edit.goal } : {}),
  }
  // A kind with nothing in it has nothing to name.
  const slidesLabel = edit.slides.length > 0 ? labelChange(edit.labels.slides, was.labels.slides) : null
  const quiz =
    edit.questions.length > 0
      ? {
          ...labelChange(edit.labels.quiz, was.labels.quiz),
          ...(edit.questionsShown !== was.questionsShown ? { questions_shown: edit.questionsShown } : {}),
        }
      : {}
  const labels = { ...(slidesLabel ? { slides: slidesLabel } : {}), ...(Object.keys(quiz).length > 0 ? { quiz } : {}) }
  return {
    ...(Object.keys(basics).length > 0 ? { basics } : {}),
    ...(Object.keys(labels).length > 0 ? { labels } : {}),
    ...(sameSlides(edit.slides, was.slides) ? {} : { slides: edit.slides.map(cleanSlide) }),
    ...(same(edit.questions, was.questions)
      ? {}
      : {
          questions: edit.questions.map(({ id, prompt, choices, correctIndex }) => ({
            id,
            prompt,
            choices,
            correctIndex,
          })),
        }),
  }
}

export const isDirty = (edit: EditDraft, base: DraftView) => Object.keys(toParts(edit, base)).length > 0

// The draft changed under the editor (a save by Mây, or by another tab). A field the author did not touch takes the new
// text; a field they did touch keeps theirs (E11-REQ-32).
export function rebase(edit: EditDraft, was: DraftView, now: DraftView): EditDraft {
  const before = toEdit(was)
  const after = toEdit(now)
  const label = (kind: keyof EditLabels): DraftLabel => {
    const [mine, old, next] = [edit.labels[kind], before.labels[kind], after.labels[kind]]
    return {
      title: mine.title === old.title ? next.title : mine.title,
      description: mine.description === old.description ? next.description : mine.description,
      optional: mine.optional === old.optional ? next.optional : mine.optional,
    }
  }
  return {
    labels: { slides: label('slides'), quiz: label('quiz') },
    title: edit.title === before.title ? after.title : edit.title,
    goal: edit.goal === before.goal ? after.goal : edit.goal,
    questionsShown: edit.questionsShown === before.questionsShown ? after.questionsShown : edit.questionsShown,
    slides: sameSlides(edit.slides, before.slides) ? after.slides : edit.slides,
    questions: same(edit.questions, before.questions) ? after.questions : edit.questions,
  }
}

// What the server would refuse, by field path (`slides.0.title`, `question 2 choices.1.text`), or none. The same check the
// server runs, so the form and the server agree. The save button waits for none.
export function problems(edit: EditDraft, base: DraftView): string[] {
  // Each part alone, so a blank title does not hide a blank slide.
  return Object.entries(toParts(edit, base)).flatMap(([key, part]) => {
    const checked = prepareDraft({ [key]: part }, base.slides)
    return checked.ok ? [] : checked.issues.map((i) => i.split(': ')[0]!)
  })
}

// Questions whose correct choice the author moved, with every explanation still as saved. Those texts may now
// contradict the key, so the editor asks the author to check them. Editing one, or saving, clears the line.
export function staleExplanations(edit: EditDraft, base: DraftView): Set<string> {
  const saved = new Map(base.questions.map((q) => [q.id, q]))
  return new Set(
    edit.questions.flatMap((q) => {
      const was = saved.get(q.id)
      if (!was || q.choices[q.correctIndex]?.id === was.choices.find((c) => c.correct)?.id) return []
      return same(
        q.choices.map((c) => c.explanation),
        was.choices.map((c) => c.explanation),
      )
        ? [q.id]
        : []
    }),
  )
}

export const isBlankDraft = (v: Pick<DraftView, 'title' | 'goal' | 'slides' | 'questions'>) =>
  !v.title && !v.goal && v.slides.length === 0 && v.questions.length === 0

export function move<T>(list: T[], from: number, by: -1 | 1): T[] {
  const to = from + by
  if (to < 0 || to >= list.length) return list
  const next = [...list]
  next.splice(to, 0, ...next.splice(from, 1))
  return next
}

// The message key of a layout name: `layoutPoints`.
export const layoutKey = (layout: Layout) => `layout${layout[0]!.toUpperCase()}${layout.slice(1)}`
