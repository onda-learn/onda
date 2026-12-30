import type { Slide } from '../lessons/lesson-content.ts'

// Readable seed definitions. The loader turns them into rows, ids and answer keys.
export type SeedChoice = { text: string; explanation: string; correct?: true }
export type SeedQuestion = { prompt: string; choices: SeedChoice[] }
// A card of review: the front is at most 200 characters, the back at most 500.
export type SeedFlashcard = { front: string; back: string }
// Background text that Mây reads to answer learners: at most 5 per lesson, title 1-120 chars, text 1-30,000.
export type SeedReference = { title: string; text: string }
// A slide without its id: the loader makes one for each.
type WithoutId<T> = T extends unknown ? Omit<T, 'id'> : never
export type SeedSlide = WithoutId<Slide>
// `transcript` is in the lesson's language. `captions` holds the other languages, by language tag, in the same text forms.
// A video is a link, or the sample file that the seed stores (`upload`).
// `title` (at most 80 characters) and `description` (at most 200) say what the activity is called and what it covers.
export type SeedActivity = { title?: string; description?: string } & (
  | { kind: 'video'; url: string; transcript?: string; captions?: Record<string, string> }
  | { kind: 'video'; upload: true }
  | { kind: 'slides'; slides: SeedSlide[] }
  | { kind: 'quiz'; questions: SeedQuestion[] }
)

export type SeedLesson = {
  key: string
  title: string
  goal: string
  contentLanguage: string
  status: 'draft' | 'published'
  activities: SeedActivity[]
  flashcards?: SeedFlashcard[]
  references?: SeedReference[]
}

export type SeedCourse = {
  is_featured?: boolean
  cover_preset?: string
  title: string
  theme: 'islands' | 'mountains' | 'space'
  description: string
  // Default: for everyone, published. `unpublished` loads it hidden. `cover` and `members` are for the seed only.
  audience?: 'everyone' | 'invited'
  status?: 'unpublished'
  cover?: true
  members?: 'learner'[]
  // Each lecture places lessons by key, in order.
  lectures: { title: string; lessons: string[] }[]
}

export type SeedContent = { lessons: SeedLesson[]; courses: SeedCourse[] }
