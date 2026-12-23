// The stored form of a fixed reply: one message part that names the topic, so the reader's language picks the words.
// The browser and the worker share this file, so it has no imports.
export const TOPICS = ['self_harm', 'sexual', 'violence'] as const
export type Topic = (typeof TOPICS)[number]

// `language` is the language of the matched term, so the reply reads in the language the learner wrote in.
// A reply the model's own text triggered, and an older row, have none: the interface language picks the words.
export const declinedPart = (topic: Topic, language?: string) => ({
  type: 'declined',
  topic,
  ...(language ? { language } : {}),
})

export function declinedLanguage(content: unknown): string | null {
  const part = (Array.isArray(content) ? content : []).find((p) => p?.type === 'declined')
  return typeof part?.language === 'string' ? part.language : null
}

export function declinedTopic(content: unknown): Topic | null {
  const part = (Array.isArray(content) ? content : []).find((p) => p?.type === 'declined')
  return TOPICS.find((t) => t === part?.topic) ?? null
}
