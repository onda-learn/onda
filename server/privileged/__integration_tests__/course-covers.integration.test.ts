import { describe, expect, it } from 'vitest'
import { courseCoverUrls } from '@/server/privileged/course-covers'
import { storeObject } from '@/server/privileged/storage'
import { insert, newCaller, service } from '@/tests/support/onda-db'

const PNG = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='),
  (c) => c.charCodeAt(0),
)

describe('courseCoverUrls with several hundred courses', () => {
  it('returns every preset and the signed URL of the uploaded cover', async () => {
    const who = await newCaller()
    const fileId = (
      await insert('files', {
        purpose: 'course_cover',
        filename: 'c.png',
        media_type: 'image/png',
        size_bytes: PNG.length,
        status: 'verified',
        verified_at: new Date().toISOString(),
      })
    ).id as string
    expect((await storeObject(service, { id: fileId, purpose: 'course_cover' }, PNG, 'image/png')).success).toBe(true)
    const course = { title: 'Covered', status: 'published', audience: 'everyone' }
    const { data, error } = await service
      .from('courses')
      .insert([
        ...Array.from({ length: 400 }, () => ({ ...course, cover_preset: 'palm', cover_file_id: null })),
        { ...course, cover_preset: null, cover_file_id: fileId },
      ])
      .select('id, cover_file_id')
    expect(error).toBeNull()
    const ids = data!.map((c) => c.id as string)
    const uploaded = data!.find((c) => c.cover_file_id)!.id as string

    const covers = await courseCoverUrls({ member: who.client, service }, who.id, ids)
    if (!covers.success) throw new Error(covers.error)
    expect(covers.data.size).toBe(401)
    expect(covers.data.get(uploaded)).toContain(`/course-covers/${fileId}`)
    for (const id of ids.filter((id) => id !== uploaded)) expect(covers.data.get(id)).toBe('/course-covers/palm.webp')
  })
})
