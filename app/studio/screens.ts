// Every mock, with its states. The first state is the default. The hub and the tests read this list.
const defs = {
  'sign-in': { title: 'Sign in', states: ['form', 'submitting', 'error', 'unavailable', 'code-email', 'code-email-error', 'code', 'code-error', 'code-resent', 'code-unavailable'] },
  'set-password': { title: 'Set password with display name', states: ['form', 'recovery', 'submitting', 'name-error', 'password-error', 'unavailable', 'expired-link', 'name-only', 'name-only-error', 'nickname-error'] },
  home: { title: 'Home: greeting, reef, keep learning, courses', states: ['courses', 'plain', 'back', 'first', 'empty', 'all-done', 'no-courses', 'reef-failed', 'long-names', 'second-island', 'may', 'review', 'share', 'my-courses'] },
  lessons: { title: 'Lessons tab: courses and lessons', states: ['courses', 'empty', 'many', 'no-match', 'none'] },
  explore: { title: 'Explore: course cover cards', states: ['many', 'few', 'no-match', 'none'] },
  'course-map': { title: 'Course map', states: ['space', 'islands', 'mountains', 'long', 'complete', 'not-found', 'stage', 'travel'] },
  video: { title: 'Lesson video', states: ['ready', 'loading', 'error', 'ended', 'save-failed', 'from-review', 'captions', 'card', 'card-reply', 'card-waiting', 'card-failed', 'card-no-transcript', 'not-reviewed', 'by-member'] },
  slides: { title: 'Lesson slides', states: ['title', 'points', 'image', 'quote', 'comparison', 'steps', 'last', 'save-failed', 'card', 'card-reply'] },
  quiz: { title: 'Quiz question', states: ['question', 'checking', 'wrong', 'correct', 'offline', 'save-failed', 'card', 'hint', 'hint-last'] },
  summary: { title: 'Lesson summary', states: ['complete', 'daily-and-lesson', 'lesson-only', 'streak-bonus', 'card', 'role-play'] },
  may: { title: 'Mây conversation', states: ['opening', 'conversation', 'typing', 'waiting', 'replying', 'failed', 'declined', 'long', 'home', 'days', 'earlier', 'earlier-loading', 'opener', 'from-ocean', 'from-review', 'from-profile', 'meeting', 'meeting-question-one', 'meeting-question-two', 'meeting-closing', 'meeting-skipped'] },
  draft: { title: 'Lesson draft with Mây', states: ['empty', 'interviewing', 'drafted', 'draft-tab', 'not-ready', 'edit', 'edit-invalid', 'edit-conflict', 'edit-failed', 'edit-locked', 'image', 'edit-image', 'edit-image-type', 'edit-image-size', 'edit-image-daily', 'running', 'failed'] },
  ocean: { title: 'My Ocean', states: ['empty', 'small', 'second', 'large', 'returning', 'new-coral', 'full', 'full-2', 'full-3', 'full-4', 'may'] },
  review: { title: 'Review', states: ['question', 'earlier', 'checked', 'empty', 'list', 'due', 'not-answered', 'may'] },
  'daily-review': { title: 'Daily review session', states: ['question', 'checking', 'wrong', 'wrong-last', 'correct', 'rating', 'offline', 'rate-failed', 'card', 'card-back', 'card-failed', 'done', 'done-star'] },
  'lesson-review': { title: 'Admin review of a shared lesson', states: ['waiting', 'decline', 'remove', 'failed', 'published'] },
  'access-lost': { title: 'Access lost', states: ['lost'] },
  privacy: { title: 'Progress privacy statement', states: ['statement'] },
  profile: { title: 'Profile', states: ['form', 'saving', 'saved', 'error', 'chosen', 'avatar-error', 'memory', 'memory-long', 'memory-empty', 'memory-confirm', 'memory-failed', 'lessons', 'lessons-empty', 'lessons-long', 'lessons-confirm', 'lessons-confirm-share', 'lessons-unmet', 'lessons-remove', 'lessons-failed', 'lessons-share', 'review-list', 'review-empty', 'may'] },
  language: { title: 'Language switch', states: ['en', 'vi'] },
} as const

export const screens = Object.entries(defs).map(([slug, d]) => ({ slug, title: d.title, states: [...d.states] as string[] }))

export type StateOf<K extends keyof typeof defs> = (typeof defs)[K]['states'][number]
export const statesOf = <K extends keyof typeof defs>(slug: K): (typeof defs)[K]['states'] => defs[slug].states
