import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  checkSlideImages,
  confirmSlideImageUpload,
  generateSlideImage,
  lessonImageFacts,
  requestSlideImageUpload,
  slideImageUrls,
  type ImageCallRecord,
  type UploadInput,
} from '@/server/privileged/slide-images'
import { createServiceClient } from '@/server/privileged/service-client'
import type { Database } from '@/server/supabase/database.types'

// Binds the service client and the system clock for the app. Tests call slide-images.ts with their own.
type Member = SupabaseClient<Database>
const deps = (member: Member) => ({ member, service: createServiceClient() })

export const requestImageUpload = (member: Member, memberId: string, input: UploadInput) =>
  requestSlideImageUpload(deps(member), memberId, input)
export const confirmImageUpload = (member: Member, memberId: string, fileId: string) =>
  confirmSlideImageUpload(deps(member), memberId, fileId)
export const generateImage = (
  member: Member,
  memberId: string,
  prompt: string,
  record?: (call: ImageCallRecord) => Promise<void>,
  signal?: AbortSignal,
) => generateSlideImage(deps(member), memberId, prompt, record, signal)
export const imageUrlsOfLesson = (member: Member, memberId: string, lessonId: string) =>
  slideImageUrls(deps(member), memberId, lessonId)
// For the draft-save and publication paths: the content names only usable slide images.
export const checkImagesOfContent = (content: unknown) => checkSlideImages(createServiceClient(), content)
export const imageFactsOfContents = (contents: unknown[]) => lessonImageFacts(createServiceClient(), contents)
