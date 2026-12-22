// Readable seed definitions. The loader turns them into rows, ids and answer keys.
export type SeedChoice = { text: string; explanation: string; correct?: true }
export type SeedQuestion = { prompt: string; choices: SeedChoice[] }
export type SeedActivity = { kind: 'video'; url: string; transcript?: string } | { kind: 'quiz'; questions: SeedQuestion[] }

export type SeedLesson = {
  key: string
  title: string
  goal: string
  contentLanguage: string
  status: 'draft' | 'published'
  activities: SeedActivity[]
}

export type SeedCourse = {
  title: string
  theme: 'islands' | 'mountains' | 'space'
  description: string
  // Each lecture places lessons by key, in order.
  lectures: { title: string; lessons: string[] }[]
}

export type SeedContent = { lessons: SeedLesson[]; courses: SeedCourse[] }
