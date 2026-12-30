import { draftLimits } from '@/server/lessons/save-draft'

// The same limit as `MAX_DOCUMENT_BYTES`, whose module runs on the server only. A test holds them equal.
export const MAX_FILE_BYTES = 4 * 1024 * 1024

export type ReferenceInput = { id?: string; title: string; text: string }

export const titleFromFile = (filename: string) =>
  filename
    .normalize('NFC')
    .replace(/\.[^.]+$/, '')
    .slice(0, draftLimits.referenceTitle)

// After a reload: a field that the author did not touch takes the new value, so a save cannot undo another writer's change.
export const rebaseReference = <T extends { title: string; text: string }>(
  form: T,
  was: { title: string; text: string },
  now: { title: string; text: string },
): T => ({
  ...form,
  title: form.title === was.title ? now.title : form.title,
  text: form.text === was.text ? now.text : form.text,
})

// A save replaces the whole list, so each item of it travels. An item that is gone by now is sent as a new one.
export function withReference(list: ReferenceInput[], item: ReferenceInput): ReferenceInput[] {
  if (list.some((r) => r.id === item.id)) return list.map((r) => (r.id === item.id ? item : r))
  return [...list, { title: item.title, text: item.text }]
}

export const withoutReference = (list: ReferenceInput[], id: string) => list.filter((r) => r.id !== id)
