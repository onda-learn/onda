import { createClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { readDocumentFile, saveReferences } from '@/features/lessons/services/lesson-references'
import { ownFiles } from '@/server/privileged/member-files'
import { lessonImageFacts } from '@/server/privileged/slide-images'
import { draftLesson, newCaller, service, type Caller } from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

const reads = {
  imageFacts: (contents: unknown[]) => lessonImageFacts(service, contents),
  ownFiles: (...args: [string, 'slide_image' | 'video', string[]]) => ownFiles(service, ...args),
}
const save = (who: Caller, lessonId: string, version: number, references: unknown) =>
  saveReferences(who.client as never, who.id, lessonId, version, references, reads)
const stored = async (lessonId: string) =>
  (await service.from('lesson_sources').select('content').eq('lesson_id', lessonId).eq('kind', 'reference')).data!
const reference = { title: 'Guide', text: 'Say what you saw.' }

describe('the author saves references from the draft screen', () => {
  it('adds them to their own draft with the next version', async () => {
    const who = await newCaller()
    const id = await draftLesson({ created_by: who.id })
    expect(await save(who, id, 1, [reference])).toMatchObject({ success: true, data: { version: 2 } })
    expect((await stored(id)).map((r) => r.content)).toEqual([{ ...reference, position: 1 }])
  })

  it('refuses another member', async () => {
    const who = await newCaller()
    const id = await draftLesson({ created_by: who.id })
    expect(await save(await newCaller(), id, 1, [reference])).toMatchObject({ success: false, error: 'not_found' })
    expect(await stored(id)).toEqual([])
  })

  it('refuses a version that is no longer the newest', async () => {
    const who = await newCaller()
    const id = await draftLesson({ created_by: who.id })
    await save(who, id, 1, [reference])
    expect(await save(who, id, 1, [])).toMatchObject({ success: false, error: 'conflict' })
    expect(await stored(id)).toHaveLength(1)
  })
})

describe('reading a file for a reference', () => {
  const file = new File(['Say what you saw.'], 'guide.txt')

  it('returns its text to an active member', async () => {
    const who = await newCaller()
    expect(await readDocumentFile(who.client as never, who.id, file)).toEqual({
      success: true,
      data: { text: 'Say what you saw.' },
    })
  })

  it('refuses a client that nobody signed in to', async () => {
    const who = await newCaller()
    const anon = createClient(localStack().url, localStack().publishableKey)
    expect(await readDocumentFile(anon as never, who.id, file)).toMatchObject({ success: false })
  })
})
