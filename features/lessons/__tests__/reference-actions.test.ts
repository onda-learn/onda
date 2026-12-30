import { describe, expect, it, vi } from 'vitest'
import { readDocumentAction, saveReferencesAction } from '@/features/lessons/actions/lesson-reference-mutation-actions'
import { readDocumentFile } from '@/features/lessons/services/lesson-references'

vi.mock('@/features/access/services/current-member', () => ({
  requireSession: async () => ({ success: false, error: 'unauthenticated' }),
}))
vi.mock('@/features/lessons/services/lesson-references', () => ({ readDocumentFile: vi.fn(), saveReferences: vi.fn() }))
vi.mock('@/server/privileged/member-files-server', () => ({ ownFiles: vi.fn() }))
vi.mock('@/server/privileged/slide-images-server', () => ({ imageFactsOfContents: vi.fn() }))

describe('the reference actions without a session', () => {
  it('reads no file for a signed-out caller', async () => {
    const form = new FormData()
    form.set('file', new File(['secret'], 'a.txt'))
    expect(await readDocumentAction(form)).toEqual({ success: false, error: 'unauthenticated' })
    expect(readDocumentFile).not.toHaveBeenCalled()
  })

  it('saves nothing for a signed-out caller', async () => {
    expect(await saveReferencesAction(crypto.randomUUID(), 1, [])).toEqual({ success: false, error: 'unauthenticated' })
  })
})
