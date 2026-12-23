import type { Slide } from '../../server/lessons/lesson-content.ts'

// Readable seed definitions. The loader turns them into rows, ids and answer keys.
export type SeedChoice = { text: string; explanation: string; correct?: true }
export type SeedQuestion = { prompt: string; choices: SeedChoice[] }
// A card of review: the front is at most 200 characters, the back at most 500.
export type SeedFlashcard = { front: string; back: string }
// A slide without its id: the loader makes one for each.
type WithoutId<T> = T extends unknown ? Omit<T, 'id'> : never
export type SeedSlide = WithoutId<Slide>
// A video is a link, or the sample file that the seed stores (`upload`).
export type SeedActivity = { kind: 'video'; url: string; transcript?: string } | { kind: 'video'; upload: true } | { kind: 'slides'; slides: SeedSlide[] } | { kind: 'quiz'; questions: SeedQuestion[] }

export type SeedLesson = {
  key: string
  title: string
  goal: string
  contentLanguage: string
  status: 'draft' | 'published'
  activities: SeedActivity[]
  flashcards?: SeedFlashcard[]
}

export type SeedCourse = {
  title: string
  theme: 'islands' | 'mountains' | 'space'
  description: string
  // Each lecture places lessons by key, in order.
  lectures: { title: string; lessons: string[] }[]
}

export type SeedContent = { lessons: SeedLesson[]; courses: SeedCourse[] }
