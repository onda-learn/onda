import { slidesContentSchema } from './lesson-content.ts'

// A slide may name a file (E11-REQ-66). The file must be a verified, kept `slide_image`; a video, a source or a file
// still waiting for its check is not an image of a slide.
export type ImageFileFact = { id: string; purpose: string; status: string; is_deleted: boolean }

// The file ids that Slides content names. Content that fails its schema names none: that content is refused elsewhere.
export function slideImageIds(content: unknown): string[] {
  const parsed = slidesContentSchema.safeParse(content)
  return parsed.success ? [...new Set(parsed.data.slides.flatMap((s) => (s.image ? [s.image.file_id] : [])))] : []
}

export const isUsableSlideImage = (fact: ImageFileFact | undefined) =>
  fact?.purpose === 'slide_image' && fact.status === 'verified' && !fact.is_deleted

// The named files that are not usable, including a file that does not exist.
export function unusableImageIds(content: unknown, facts: readonly ImageFileFact[]): string[] {
  const byId = new Map(facts.map((f) => [f.id, f]))
  return slideImageIds(content).filter((id) => !isUsableSlideImage(byId.get(id)))
}
