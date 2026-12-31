import type { SlidesLesson } from '@/features/learning/components/lesson-slides-view'
import type { Slide } from '@/server/lessons/lesson-content'
import { activityTitles } from '../../_lib/activities'

export const lesson: SlidesLesson = {
  lessonTitle: 'Ask without leading',
  activityIndex: 1,
  activityCount: 3,
  activityTitle: 'Open or closed',
  activityDescription: 'Spot the question that hands over the answer.',
  activityTitles,
}

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`

export const imageUrls = { [id(3)]: '/brand/may.svg' }
export const slides: Slide[] = [
  { id: id(1), layout: 'title', title: 'Ask without leading', subtitle: 'Two minutes to a better question' },
  {
    id: id(2),
    layout: 'points',
    title: 'A leading question',
    points: ['Hands your friend the answer', 'Gets a yes or a no', 'Ends the story before it starts'],
  },
  {
    id: id(3),
    layout: 'image',
    title: 'What a good question looks like',
    caption: 'A question that opens a door',
    image: { file_id: id(7), alt: 'A whale holding a small sign' },
  },
  {
    id: id(4),
    layout: 'quote',
    quote: 'Ask what happened, not whether it was bad.',
    attribution: 'A colleague, after a long week',
  },
  {
    id: id(5),
    layout: 'comparison',
    title: 'Closed or open',
    left: { label: 'Closed', points: ['Was the traffic bad?', 'Got a yes or a no'] },
    right: { label: 'Open', points: ['What happened on the way?', 'Gets a story'] },
  },
  {
    id: id(6),
    layout: 'steps',
    title: 'Try it today',
    steps: ['Pick one person to talk to', 'Ask what or how', 'Wait before you speak again'],
  },
]

// The index each state opens on.
export const START: Record<string, number> = {
  title: 0,
  points: 1,
  image: 2,
  quote: 3,
  comparison: 4,
  steps: 5,
  last: 5,
  'video-left': 5,
  'save-failed': 5,
}
