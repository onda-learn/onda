import { describe, expect, it } from 'vitest'
import {
  isBlankDraft,
  isDirty,
  move,
  newQuestion,
  newSlide,
  problems,
  rebase,
  staleExplanations,
  toEdit,
  toParts,
} from '../draft-form.ts'
import type { DraftView } from '../services/draft-view.ts'

const id = () => crypto.randomUUID()
const base = (): DraftView => {
  const [a, b] = [id(), id()]
  return {
    id: id(),
    version: 3,
    updates: null,
    title: 'Feedback',
    goal: 'Say what you saw',
    slides: [
      { id: id(), layout: 'title', title: 'Hello', subtitle: 'Sub' },
      { id: id(), layout: 'points', title: 'Points', points: ['One'] },
    ],
    questions: [
      {
        id: id(),
        prompt: 'Which?',
        choices: [
          { id: a, text: 'A', correct: false, explanation: 'no' },
          { id: b, text: 'B', correct: true, explanation: 'yes' },
        ],
      },
    ],
    labels: {
      slides: { title: 'Basics', description: 'The idea', optional: false },
      quiz: { title: '', description: '', optional: false },
    },
    questionsShown: 1,
    flashcards: [],
    notes: [],
    references: [],
    unmet: [],
    imageUrls: {},
  }
}

describe('toParts', () => {
  it('sends nothing for an untouched draft, and only the parts that changed', () => {
    const view = base()
    expect(toParts(toEdit(view), view)).toEqual({})
    expect(isDirty(toEdit(view), view)).toBe(false)
    const edit = toEdit(view)
    edit.title = 'New'
    expect(toParts(edit, view)).toEqual({ basics: { title: 'New' } })
    edit.questions[0]!.correctIndex = 0
    expect(Object.keys(toParts(edit, view))).toEqual(['basics', 'questions'])
  })

  it('leaves out a blank optional field and says `image: null` for a slide with no picture', () => {
    const view = base()
    const edit = toEdit(view)
    edit.slides = [{ ...edit.slides[0]!, subtitle: '' } as never, edit.slides[1]!]
    expect(toParts(edit, view).slides![0]).toEqual({
      id: edit.slides[0]!.id,
      layout: 'title',
      title: 'Hello',
      image: null,
    })
  })

  it('treats a blank optional field as no change', () => {
    const view = { ...base(), slides: [{ id: id(), layout: 'title' as const, title: 'Hello' }] }
    const edit = toEdit(view)
    edit.slides = [{ ...edit.slides[0]!, subtitle: '' } as never]
    expect(isDirty(edit, view)).toBe(false)
  })
})

describe('problems', () => {
  it('names the field the server would refuse, and none for a valid edit', () => {
    const view = base()
    const edit = toEdit(view)
    expect(problems(edit, view)).toEqual([])
    edit.slides = [{ ...edit.slides[0]!, title: '' } as never, edit.slides[1]!]
    expect(problems(edit, view)).toContain('slides.0.title')
    edit.slides = [{ ...edit.slides[0]!, title: 'x'.repeat(81) } as never, edit.slides[1]!]
    expect(problems(edit, view).length).toBeGreaterThan(0)
  })

  it('refuses a new slide that is blank, a new question that is blank and a deck of 11', () => {
    const view = base()
    const edit = toEdit(view)
    edit.slides = [...edit.slides, newSlide('points')]
    expect(problems(edit, view).length).toBeGreaterThan(0)
    const more = toEdit(view)
    more.questions = [...more.questions, newQuestion()]
    expect(problems(more, view).join()).toContain('question 2')
    const eleven = toEdit(view)
    eleven.slides = Array.from({ length: 11 }, (_, i) => ({ id: id(), layout: 'title', title: `S${i}` }) as never)
    expect(problems(eleven, view).length).toBeGreaterThan(0)
  })

  it('refuses an empty deck', () => {
    const view = base()
    const edit = toEdit(view)
    edit.slides = []
    expect(problems(edit, view).length).toBeGreaterThan(0)
  })
})

describe('rebase', () => {
  it('keeps what the author changed and takes the rest from the new draft', () => {
    const was = base()
    const edit = toEdit(was)
    edit.title = 'My title'
    const now: DraftView = { ...was, version: 4, title: 'Mây title', goal: 'Mây goal', questions: [] }
    const next = rebase(edit, was, now)
    expect(next.title).toBe('My title')
    expect(next.goal).toBe('Mây goal')
    expect(next.questions).toEqual([])
    expect(next.slides).toEqual(was.slides)
  })
})

describe('labels', () => {
  it('sends only the changed field, and null for a cleared one', () => {
    const view = base()
    const edit = toEdit(view)
    expect(toParts(edit, view).labels).toBeUndefined()
    edit.labels.quiz.title = 'Check yourself'
    expect(toParts(edit, view)).toEqual({ labels: { quiz: { title: 'Check yourself' } } })
    edit.labels.quiz.title = '  '
    expect(isDirty(edit, view)).toBe(false)
    edit.labels.slides.description = ' '
    expect(toParts(edit, view)).toEqual({ labels: { slides: { description: null } } })
  })

  it('sends a typed title with the first slides, and no label for a kind with nothing in it', () => {
    const view: DraftView = { ...base(), slides: [], labels: { slides: null, quiz: null } }
    const edit = toEdit(view)
    expect(edit.labels.slides).toEqual({ title: '', description: '', optional: false })
    edit.labels.slides.title = 'Basics'
    expect(toParts(edit, view)).toEqual({})
    edit.slides = [newSlide('points')]
    expect(toParts(edit, view).labels).toEqual({ slides: { title: 'Basics' } })
  })

  it('keeps a touched field and takes an untouched one on rebase', () => {
    const was = base()
    const edit = toEdit(was)
    edit.labels.slides.title = 'Mine'
    const now: DraftView = {
      ...was,
      version: 4,
      labels: {
        slides: { title: 'Theirs', description: 'New', optional: false },
        quiz: { title: 'Quiz', description: '', optional: false },
      },
    }
    expect(rebase(edit, was, now).labels).toEqual({
      slides: { title: 'Mine', description: 'New', optional: false },
      quiz: { title: 'Quiz', description: '', optional: false },
    })
  })

  it('names an over-long title', () => {
    const view = base()
    const edit = toEdit(view)
    edit.labels.slides.title = 'x'.repeat(81)
    expect(problems(edit, view)).toEqual(['labels.slides.title'])
  })
})

describe('questions shown', () => {
  it('is sent under labels.quiz only when it changed and the draft has questions', () => {
    const view = base()
    const edit = toEdit(view)
    expect(edit.questionsShown).toBe(1)
    edit.questionsShown = 3
    expect(toParts(edit, view)).toEqual({ labels: { quiz: { questions_shown: 3 } } })
    expect(isDirty(edit, view)).toBe(true)
    edit.labels.quiz.title = 'Check'
    expect(toParts(edit, view)).toEqual({ labels: { quiz: { title: 'Check', questions_shown: 3 } } })
    edit.questions = []
    expect(toParts(edit, view).labels).toBeUndefined()
  })

  it('keeps a changed number on rebase and takes the new one otherwise', () => {
    const was = base()
    const now: DraftView = { ...was, version: 4, questionsShown: 5 }
    expect(rebase(toEdit(was), was, now).questionsShown).toBe(5)
    expect(rebase({ ...toEdit(was), questionsShown: 2 }, was, now).questionsShown).toBe(2)
  })
})

describe('move', () => {
  it('swaps with the neighbour and stops at the ends', () => {
    expect(move([1, 2, 3], 1, -1)).toEqual([2, 1, 3])
    expect(move([1, 2, 3], 1, 1)).toEqual([1, 3, 2])
    expect(move([1, 2, 3], 0, -1)).toEqual([1, 2, 3])
    expect(move([1, 2, 3], 2, 1)).toEqual([1, 2, 3])
  })
})

describe('staleExplanations', () => {
  it('flags a question whose correct choice changed while no explanation was edited, and only that one', () => {
    const view = base()
    const edit = toEdit(view)
    expect(staleExplanations(edit, view)).toEqual(new Set())
    edit.questions[0]!.correctIndex = 0
    expect(staleExplanations(edit, view)).toEqual(new Set([view.questions[0]!.id]))
    edit.questions[0]!.choices[1]!.explanation = 'Now it is wrong because...'
    expect(staleExplanations(edit, view)).toEqual(new Set())
  })

  it('ignores a new question and a draft whose saved correct choice is the edited one', () => {
    const view = base()
    const edit = toEdit(view)
    edit.questions.push(newQuestion())
    expect(staleExplanations(edit, view)).toEqual(new Set())
  })
})

describe('isBlankDraft', () => {
  it('is true only when nothing was written', () => {
    const view = base()
    expect(isBlankDraft(view)).toBe(false)
    expect(isBlankDraft({ ...view, title: '', goal: '', slides: [], questions: [] })).toBe(true)
  })
})

describe('an optional part', () => {
  it('sends only the tick that changed', () => {
    const view = base()
    const edit = toEdit(view)
    edit.labels.quiz.optional = true
    expect(toParts(edit, view)).toEqual({ labels: { quiz: { optional: true } } })
  })

  it('takes the saved value of a tick the author did not touch', () => {
    const was = base()
    const now: DraftView = {
      ...was,
      version: 4,
      labels: { ...was.labels, slides: { ...was.labels.slides!, optional: true } },
    }
    const edit = toEdit(was)
    edit.labels.quiz.optional = true
    const next = rebase(edit, was, now)
    expect([next.labels.slides.optional, next.labels.quiz.optional]).toEqual([true, true])
  })
})
