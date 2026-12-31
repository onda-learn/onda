import type { ThreadItem } from '@/features/companion/chat-state'
import type { DraftView } from '@/features/lessons/services/draft-view'

const id = (n: number) => `5b1c0f3e-0000-4000-8000-${String(n).padStart(12, '0')}`

export const empty: DraftView = {
  id: id(1),
  version: 1,
  updates: null,
  title: '',
  goal: '',
  slides: [],
  questions: [],
  questionsShown: 1,
  labels: { slides: null, quiz: null },
  flashcards: [],
  notes: [],
  references: [],
  unmet: ['lesson_title', 'lesson_goal', 'lesson_has_video_or_slides', 'lesson_has_quiz'],
  imageUrls: {},
}

export const drafted: DraftView = {
  id: id(2),
  version: 4,
  updates: null,
  unmet: [],
  imageUrls: {},
  questionsShown: 1,
  flashcards: [
    { id: id(30), front: 'What do you say first?', back: 'What you saw.' },
    { id: id(31), front: 'What do you end with?', back: 'A question.' },
  ],
  references: [],
  notes: [{ id: id(40), text: 'I use this with new team leads.\nThey skip the question most often.' }],
  title: 'Giving feedback that helps',
  goal: 'Say what you saw, what it caused, and ask a question.',
  labels: {
    slides: {
      title: 'The three steps',
      description: 'What to say, in order, with a good and a bad example.',
      optional: false,
    },
    quiz: { title: 'Check yourself', description: 'Two questions about describing what you saw.', optional: false },
  },
  slides: [
    { id: id(10), layout: 'title', title: 'Giving feedback that helps', subtitle: 'Three steps, one minute' },
    {
      id: id(11),
      layout: 'steps',
      title: 'Three steps',
      steps: ['Say what you saw', 'Say what it caused', 'Ask a question'],
    },
    {
      id: id(12),
      layout: 'comparison',
      title: 'Two ways to say it',
      left: { label: 'Judging', points: ['You were rude.'] },
      right: { label: 'Describing', points: ['You spoke over Minh twice.'] },
    },
    { id: id(13), layout: 'quote', quote: 'Describe what you saw. Leave the verdict out.' },
  ],
  questions: [
    {
      id: id(20),
      prompt: 'Which sentence describes what you saw?',
      choices: [
        {
          id: id(21),
          text: 'You were rude in the meeting.',
          correct: false,
          explanation: 'That is a verdict, not what happened.',
        },
        {
          id: id(22),
          text: 'You spoke over Minh twice in the meeting.',
          correct: true,
          explanation: 'It states what happened, so the other person can agree.',
        },
      ],
    },
    {
      id: id(23),
      prompt: 'What comes after the effect?',
      choices: [
        { id: id(24), text: 'A question', correct: true, explanation: 'A question invites the other person in.' },
        { id: id(25), text: 'A warning', correct: false, explanation: 'A warning closes the talk.' },
        { id: id(26), text: 'A joke', correct: false, explanation: 'A joke hides the point.' },
      ],
    },
  ],
}

// Slides only: the quiz is still missing.
export const noQuiz: DraftView = { ...drafted, questions: [], unmet: ['lesson_has_quiz'] }

// The first slide carries a picture, served from the app's own assets in the studio.
export const withImage: DraftView = {
  ...drafted,
  slides: [
    {
      ...drafted.slides[0]!,
      image: { file_id: id(30), alt: 'A whale holding a small sign' },
    } as DraftView['slides'][number],
    ...drafted.slides.slice(1),
  ],
  imageUrls: { [id(10)]: '/brand/may.svg' },
  labels: { ...drafted.labels, quiz: { ...drafted.labels.quiz!, optional: true } },
}

const say = (n: number, kind: 'learner' | 'may', text: string): ThreadItem => ({ id: `m${n}`, kind, text })

export const interviewing: ThreadItem[] = [
  say(1, 'learner', 'I want to teach new managers how to give feedback.'),
  say(2, 'may', 'Nice topic. What should they be able to do afterwards? And have they given feedback before?'),
  say(3, 'learner', 'Say what they saw first, then the effect, then ask a question. Most have never done it.'),
  say(4, 'may', 'Got it. Anything you want them to avoid saying?'),
]

export const afterDraft: ThreadItem[] = [
  ...interviewing,
  say(5, 'learner', 'Judging words. Use “You were rude” as the bad example.'),
  say(6, 'may', 'I wrote a first draft: four slides and two questions. Tell me what to change.'),
]

// A blank draft with references, so the section is in view.
export const withReferences: DraftView = {
  ...empty,
  references: [
    {
      id: id(50),
      title: 'Feedback handbook',
      text: 'Start with what you saw. Name the moment and the words, not the person.\nThen say what it caused, and ask what they make of it.',
    },
    {
      id: id(51),
      title: 'Questions new team leads ask after their first month on the job',
      text: 'What if they disagree?',
    },
  ],
}
export const fullReferences: DraftView = {
  ...empty,
  references: Array.from({ length: 5 }, (_, i) => ({
    id: id(60 + i),
    title: `Handout ${i + 1}`,
    text: 'Say what you saw.',
  })),
}
