import type { LessonToReview } from '@/features/lessons/services/lesson-review'
import type { MyLesson } from '@/features/lessons/services/member-lessons'

// Newest first, as the list returns them.
export const lessons: MyLesson[] = [
  { id: '3c6d2f0a-6a3e-4c1b-8d1a-000000000001', title: 'Asking for feedback', state: 'draft', edition: 1 },
  { id: '3c6d2f0a-6a3e-4c1b-8d1a-000000000002', title: '', state: 'draft', edition: 1 },
  { id: '3c6d2f0a-6a3e-4c1b-8d1a-000000000003', title: 'Running a short meeting', state: 'waiting', edition: 1 },
  {
    id: '3c6d2f0a-6a3e-4c1b-8d1a-000000000007',
    title: 'Giving a clear brief',
    state: 'declined',
    edition: 1,
    note: 'Add one more example to the quiz.',
  },
  { id: '3c6d2f0a-6a3e-4c1b-8d1a-000000000004', title: 'Open and closed questions', state: 'published', edition: 1 },
]

export const longLessons: MyLesson[] = [
  {
    id: '3c6d2f0a-6a3e-4c1b-8d1a-000000000005',
    title:
      'How to give feedback that a colleague can use the same day, without making it feel like a review of their whole year',
    state: 'draft',
    edition: 1,
  },
  {
    id: '3c6d2f0a-6a3e-4c1b-8d1a-000000000006',
    title: 'Supercalifragilisticexpialidocious-and-other-long-words-that-never-break-the-line-of-a-narrow-phone',
    state: 'declined',
    edition: 1,
    note: 'Supercalifragilisticexpialidocious-and-other-long-words-that-never-break-the-line-of-a-narrow-phone-either',
  },
]

// Updates in each state, each before the lesson it updates.
const updated = (n: number) => `3c6d2f0a-6a3e-4c1b-8d1a-0000000000${n}`
export const updateLessons: MyLesson[] = [
  { id: updated(21), title: 'Running a short meeting', state: 'draft', edition: 1, updates: updated(31) },
  { id: updated(31), title: 'Running a short meeting', state: 'published', edition: 1 },
  { id: updated(22), title: 'Giving a clear brief', state: 'waiting', edition: 1, updates: updated(32) },
  { id: updated(32), title: 'Giving a clear brief', state: 'published', edition: 1 },
  {
    id: updated(23),
    title: 'Asking for feedback',
    state: 'declined',
    note: 'Keep the first example.',
    edition: 1,
    updates: updated(33),
  },
  { id: updated(33), title: 'Asking for feedback', state: 'published', edition: 1 },
  { id: updated(34), title: 'Open and closed questions', state: 'published', edition: 2 },
]

// Oldest first, as the admin's list returns them.
export const toReview: LessonToReview[] = [
  {
    id: '3c6d2f0a-6a3e-4c1b-8d1a-000000000011',
    title: 'Running a short meeting',
    author: 'Lan',
    isUpdate: false,
    sharedAt: '2026-12-20T08:00:00+00:00',
  },
  {
    id: '3c6d2f0a-6a3e-4c1b-8d1a-000000000012',
    title: 'Giving a clear brief with a very long title that wraps over two lines on a narrow phone',
    author: 'Minh',
    isUpdate: true,
    sharedAt: '2026-12-22T08:00:00+00:00',
  },
]
