// The stored form of a fixed reply: one message part that names the topic, so the reader's language picks the words.
// The browser and the worker share this file, so it has no imports.
export const TOPICS = ['self_harm', 'sexual', 'violence'] as const
export type Topic = (typeof TOPICS)[number]

export const declinedPart = (topic: Topic) => ({ type: 'declined', topic })

export function declinedTopic(content: unknown): Topic | null {
  const part = (Array.isArray(content) ? content : []).find((p) => p?.type === 'declined')
  return TOPICS.find((t) => t === part?.topic) ?? null
}
