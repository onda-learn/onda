import { describe, expect, it } from 'vitest'
import { pagedList, placeOf, startPagedList, type PagedEvent, type PagedState } from '@/features/shared/use-paged-list'

type Row = { id: string }
type State = PagedState<Row, number>
const rows = (...ids: string[]) => ids.map((id) => ({ id }))
const page = (next: number | null, ...ids: string[]) => ({ items: rows(...ids), next })
const run = (state: State, ...events: PagedEvent<Row, number>[]) => events.reduce(pagedList<Row, number>, state)
const start = () => startPagedList<Row, number>(page(2, 'a', 'b'))
const loaded = (state: State, p = page(null)) => ({ type: 'loaded', id: state.pending!.id, page: p }) as const
const ids = (s: State) => s.items.map((r) => r.id)

describe('pagedList', () => {
  it('appends the next page without a row it already holds', () => {
    const asked = run(start(), { type: 'more' })
    expect(asked.pending?.request).toEqual({ search: '', after: 2 })
    const done = run(asked, loaded(asked, page(4, 'b', 'c')))
    expect(ids(done)).toEqual(['a', 'b', 'c'])
    expect(done.next).toBe(4)
    expect(done.pending).toBeNull()
  })

  it('loads one page at a time, and none when nothing follows', () => {
    const asked = run(start(), { type: 'more' })
    expect(run(asked, { type: 'more' })).toBe(asked)
    const end = startPagedList<Row, number>(page(null, 'a'))
    expect(run(end, { type: 'more' })).toBe(end)
  })

  it('keeps the rows while a search waits, and drops the late answer of an older load', () => {
    const more = run(start(), { type: 'more' })
    const searching = run(more, { type: 'type', query: 'x' })
    expect(ids(searching)).toEqual(['a', 'b'])
    expect(searching.pending).toMatchObject({ delay: 300, request: { search: 'x', after: null } })
    expect(run(searching, loaded(more, page(9, 'z')))).toBe(searching)
    expect(run(searching, { type: 'failed', id: more.pending!.id })).toBe(searching)
    expect(run(searching, { type: 'more' })).toBe(searching)
    const done = run(searching, loaded(searching, page(null, 'x')))
    expect(ids(done)).toEqual(['x'])
    expect(done.next).toBeNull()
  })

  it('searches an empty query too', () => {
    const state = run(start(), { type: 'type', query: 'x' }, { type: 'type', query: '' })
    expect(state.pending?.request).toEqual({ search: '', after: null })
  })

  it('keeps the rows on a failure and retries the failed read only', () => {
    const asked = run(start(), { type: 'more' })
    const failed = run(asked, { type: 'failed', id: asked.pending!.id })
    expect(ids(failed)).toEqual(['a', 'b'])
    expect(run(failed, { type: 'more' })).toBe(failed)
    const again = run(failed, { type: 'retry' })
    expect(again.failed).toBeNull()
    expect(again.pending).toMatchObject({ delay: 0, request: { search: '', after: 2 } })
    expect(ids(run(again, loaded(again, page(null, 'c'))))).toEqual(['a', 'b', 'c'])
  })

  it('drops the rows of the old query when a search fails, and searches again on a retry', () => {
    const asked = run(start(), { type: 'type', query: 'x' })
    const failed = run(asked, { type: 'failed', id: asked.pending!.id })
    expect(failed.items).toEqual([])
    expect(failed.next).toBeNull()
    expect(run(failed, { type: 'retry' }).pending?.request).toEqual({ search: 'x', after: null })
    expect(placeOf(failed, 0)).toMatchObject({ query: 'x' })
  })

  it('saves the rows on screen, and keeps the saved place until a return has ended', () => {
    expect(placeOf(start(), 40)).toEqual({ query: '', count: 2, y: 40 })
    const place = { query: 'x', count: 60, y: 900 }
    const asked = run(start(), { type: 'return', ...place })
    expect(placeOf(asked, 40)).toEqual(place)
    expect(placeOf(run(asked, { type: 'failed', id: asked.pending!.id }), 40)).toEqual(place)
    expect(placeOf(run(asked, loaded(asked, page(null, 'c'))), 40)).toEqual({ query: 'x', count: 1, y: 40 })
  })

  it('returns to the saved query, count and place, and pages that query after', () => {
    const asked = run(start(), { type: 'return', query: 'x', count: 500, y: 900 })
    expect(asked.query).toBe('x')
    expect(asked.pending?.request).toEqual({ search: 'x', after: null, limit: 300 })
    const done = run(asked, loaded(asked, page(7, 'c', 'd')))
    expect(ids(done)).toEqual(['c', 'd'])
    expect(done.scrollTo).toBe(900)
    expect(run(done, { type: 'more' }).pending?.request).toEqual({ search: 'x', after: 7 })
  })
})
