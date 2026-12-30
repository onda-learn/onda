import { describe, expect, it } from 'vitest'
import {
  MAX_FILE_BYTES,
  rebaseReference,
  titleFromFile,
  withoutReference,
  withReference,
} from '@/features/lessons/reference-form'
import { MAX_DOCUMENT_BYTES } from '@/server/lessons/document-text'
import { draftLimits } from '@/server/lessons/save-draft'

const a = { id: 'a', title: 'A', text: 'One' }
const b = { id: 'b', title: 'B', text: 'Two' }

describe('the reference form', () => {
  it('refuses in the browser what the server would refuse for its size', () => {
    expect(MAX_FILE_BYTES).toBe(MAX_DOCUMENT_BYTES)
  })

  it('names a reference after its file, without the extension and within the limit', () => {
    expect(titleFromFile('Sales guide.v2.PDF')).toBe('Sales guide.v2')
    expect(titleFromFile(`${'x'.repeat(200)}.md`)).toHaveLength(draftLimits.referenceTitle)
  })

  it('sends the whole list: an edited item keeps its id and its place, a new one goes last', () => {
    expect(withReference([a, b], { id: 'a', title: 'A2', text: 'One' })).toEqual([{ ...a, title: 'A2' }, b])
    expect(withReference([a], { title: 'C', text: 'Three' })).toEqual([a, { title: 'C', text: 'Three' }])
  })

  it('sends an item that is gone by now as a new one, so its text is not refused', () => {
    expect(withReference([b], { id: 'a', title: 'A', text: 'One' })).toEqual([b, { title: 'A', text: 'One' }])
  })

  it('keeps what the author typed and takes the rest from the reloaded reference', () => {
    const now = { ...a, title: 'New title', text: 'New text' }
    expect(rebaseReference({ title: 'Typed', text: a.text }, a, now)).toEqual({ title: 'Typed', text: 'New text' })
    expect(rebaseReference({ title: a.title, text: 'Typed' }, a, now)).toEqual({ title: 'New title', text: 'Typed' })
  })

  it('removes one item and keeps the rest', () => {
    expect(withoutReference([a, b], 'a')).toEqual([b])
  })
})
