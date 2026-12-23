import type { LessonToReview } from '@/features/lessons/services/lesson-review'
import type { MyLesson } from '@/features/lessons/services/member-lessons'

// Newest first, as the list returns them.
export const lessons: MyLesson[] = [
  { id: '3c6d2f0a-6a3e-4c1b-8d1a-000000000001', title: 'Asking for feedback', state: 'draft' },
  { id: '3c6d2f0a-6a3e-4c1b-8d1a-000000000002', title: '', state: 'draft' },
  { id: '3c6d2f0a-6a3e-4c1b-8d1a-000000000003', title: 'Running a short meeting', state: 'waiting' },
  {
    id: '3c6d2f0a-6a3e-4c1b-8d1a-000000000007',
    title: 'Giving a clear brief',
    state: 'declined',
    note: 'Add one more example to the quiz.',
  },
  { id: '3c6d2f0a-6a3e-4c1b-8d1a-000000000004', title: 'Open and closed questions', state: 'published' },
]

export const longLessons: MyLesson[] = [
  {
    id: '3c6d2f0a-6a3e-4c1b-8d1a-000000000005',
    title:
      'How to give feedback that a colleague can use the same day, without making it feel like a review of their whole year',
    state: 'draft',
  },
  {
    id: '3c6d2f0a-6a3e-4c1b-8d1a-000000000006',
    title: 'Supercalifragilisticexpialidocious-and-other-long-words-that-never-break-the-line-of-a-narrow-phone',
    state: 'declined',
    note: 'Supercalifragilisticexpialidocious-and-other-long-words-that-never-break-the-line-of-a-narrow-phone-either',
  },
]

// Oldest first, as the admin's list returns them.
export const toReview: LessonToReview[] = [
  {
    id: '3c6d2f0a-6a3e-4c1b-8d1a-000000000011',
    title: 'Running a short meeting',
    author: 'Lan',
    sharedAt: '2026-12-20T08:00:00+00:00',
  },
  {
    id: '3c6d2f0a-6a3e-4c1b-8d1a-000000000012',
    title: 'Giving a clear brief with a very long title that wraps over two lines on a narrow phone',
    author: 'Minh',
    sharedAt: '2026-12-22T08:00:00+00:00',
  },
]
