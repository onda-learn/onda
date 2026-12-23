import type { SupabaseClient } from '@supabase/supabase-js'
import { readFileSync } from 'node:fs'
import { insertContent, prepareContent } from '../server/content/load-content.ts'
import type { SeedContent } from '../server/content/types.ts'
import { storeObject } from '../server/privileged/storage.ts'
import { SEED_IMAGE_FILE_ID, SEED_VIDEO_FILE_ID } from './seed-data/content.ts'

// The only image the seed lessons name. Its row is made after the lessons are checked.
const seedImageFact = { id: SEED_IMAGE_FILE_ID, purpose: 'slide_image', status: 'verified', is_deleted: false }

const must = ({ error }: { error: { message: string } | null }, what: string) => {
  if (error) throw new Error(`seed ${what}: ${error.message}`)
}

// The sample image: a verified `slide_image` file with its object in storage.
async function seedImage(client: SupabaseClient, adminId: string) {
  const bytes = new Uint8Array(readFileSync(new URL('./seed-data/sample-slide.png', import.meta.url)))
  must(await client.from('files').upsert({ id: SEED_IMAGE_FILE_ID, purpose: 'slide_image', filename: 'sample-slide.png', media_type: 'image/png', size_bytes: bytes.length, status: 'verified', verified_at: new Date().toISOString(), created_by: adminId }, { ignoreDuplicates: true }), 'image row')
  const stored = await storeObject(client, { id: SEED_IMAGE_FILE_ID, purpose: 'slide_image' }, bytes, 'image/png', { replace: true })
  if (!stored.success) throw new Error(`seed image object: ${stored.error}`)
}

// The sample video: a verified `video` file with its object in private storage.
async function seedVideo(client: SupabaseClient, adminId: string) {
  const bytes = new Uint8Array(readFileSync(new URL('./seed-data/sample-video.mp4', import.meta.url)))
  must(await client.from('files').upsert({ id: SEED_VIDEO_FILE_ID, purpose: 'video', filename: 'sample-video.mp4', media_type: 'video/mp4', size_bytes: bytes.length, status: 'verified', verified_at: new Date().toISOString(), created_by: adminId }, { ignoreDuplicates: true }), 'video row')
  const stored = await storeObject(client, { id: SEED_VIDEO_FILE_ID, purpose: 'video' }, bytes, 'video/mp4', { replace: true })
  if (!stored.success) throw new Error(`seed video object: ${stored.error}`)
}

// Loads all of the sample content, or nothing when one of its lessons is already there.
export async function seedContent(client: SupabaseClient, adminId: string, content: SeedContent): Promise<void> {
  const prepared = prepareContent(content, adminId, { imageFiles: [seedImageFact], videoFileId: SEED_VIDEO_FILE_ID })

  const existing = await client.from('lessons').select('id').in('title', content.lessons.map((l) => l.title)).limit(1)
  must(existing, 'lookup')
  if (existing.data?.length) {
    console.log('Lessons already loaded; skipping content.')
    return
  }

  await seedImage(client, adminId)
  await seedVideo(client, adminId)
  await insertContent(client, prepared)
}
