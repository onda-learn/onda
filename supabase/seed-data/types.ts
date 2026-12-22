// Readable seed definitions. The loader turns them into rows, ids and answer keys.
export type SeedChoice = { text: string; explanation: string; correct?: true }
export type SeedQuestion = { prompt: string; choices: SeedChoice[] }
// A card of review: the front is at most 200 characters, the back at most 500.
export type SeedFlashcard = { front: string; back: string }
export type SeedActivity = { kind: 'video'; url: string; transcript?: string } | { kind: 'quiz'; questions: SeedQuestion[] }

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
