import type { LessonView } from '@/features/learning/services/lesson-reads'
import type { ReviewKey } from '@/features/lessons/services/lesson-review'

const id = (n: number) => `00000000-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`

export const lesson: LessonView = {
  id: id(1),
  title: 'Ask without leading',
  goal: 'Ask a question that opens a story.',
  preview: false,
  isAuthor: false,
  version: 3,
  updatedSince: false,
  notReviewed: true,
  author: { displayName: 'Lan', avatar: 'turtle' },
  lectureTitle: null,
  completed: [],
  attemptedQuestionIds: [],
  activities: [
    {
      id: id(2),
      kind: 'video',
      isOptional: false,
      position: 1,
      title: 'Watch the question land',
      description: 'One minute: the same moment, asked two ways.',
      video: { source: 'link', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', provider: 'youtube' },
      slides: [],
      questions: [],
      questionsShown: 1,
    },
    {
      id: id(3),
      kind: 'slides',
      isOptional: true,
      position: 2,
      title: 'Open or closed',
      description: 'Spot the question that hands over the answer.',
      video: null,
      slides: [
        { id: id(4), layout: 'title', title: 'Ask without leading', subtitle: 'Two minutes to a better question' },
        {
          id: id(5),
          layout: 'points',
          title: 'A leading question',
          points: ['Hands your friend the answer', 'Gets a yes or a no'],
        },
      ],
      questions: [],
      questionsShown: 1,
    },
    {
      id: id(6),
      kind: 'quiz',
      isOptional: false,
      position: 3,
      title: 'Spot the open question',
      description: null,
      video: null,
      slides: [],
      questions: [
        {
          id: id(7),
          position: 1,
          prompt: 'Which question opens a story?',
          choices: [
            { id: id(8), text: 'Was the traffic bad?' },
            { id: id(9), text: 'What happened on the way?' },
          ],
        },
        {
          id: id(12),
          position: 2,
          prompt: 'What does a leading question hand over?',
          choices: [
            { id: id(13), text: 'The answer' },
            { id: id(14), text: 'A story' },
          ],
        },
      ],
      questionsShown: 1,
    },
  ],
}

export const flashcards = [{ id: id(10), front: 'How can you invite a story?', back: 'Ask what happened.' }]
export const notes = [{ id: id(11), text: 'Ask learners to try this with a colleague.' }]

export const keys: Record<string, ReviewKey> = {
  [id(7)]: {
    correctChoiceId: id(9),
    explanations: { [id(8)]: 'It gets a yes or a no.', [id(9)]: 'It asks for what happened, so it gets a story.' },
  },
  [id(12)]: {
    correctChoiceId: id(13),
    explanations: { [id(13)]: 'Your friend only has to agree.', [id(14)]: 'A story comes from an open question.' },
  },
}
export const references = [
  {
    id: id(50),
    title: 'Feedback handbook',
    text: 'Start with what you saw. Name the moment and the words, not the person.\nThen say what it caused, and ask what they make of it.',
  },
]
