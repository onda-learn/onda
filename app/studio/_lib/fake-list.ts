import { filterByTitle } from '@/features/shared/filter-by-title'
import type { LoadPage, Paged } from '@/features/shared/paged'
import { fail, ok } from '@/server/result'

const PAGE = 12

// Fixtures over and over, numbered, so a list has more than one page.
export const repeated = <T extends { id: string; title: string }>(items: T[], times: number): T[] => [
  ...items,
  ...Array.from({ length: times - 1 }, (_, n) =>
    items.map((i) => ({ ...i, id: `${i.id}-${n + 2}`, title: `${i.title} ${n + 2}` })),
  ).flat(),
]

const pageOf = <T>(items: T[], start: number, limit = PAGE): Paged<T, number> => ({
  items: items.slice(start, start + limit),
  next: start + limit < items.length ? start + limit : null,
})

// A list's server side over fixtures, with no network. `loading-more` never answers for a later page;
// `more-failed` refuses the first one asked and answers the retry.
export function fakeList<T extends { title: string }>(items: T[], state: string, query = '') {
  let refused = false
  const load: LoadPage<T, number> = async ({ search, after, limit }) => {
    if (after !== null && state === 'loading-more') return new Promise(() => {})
    if (after !== null && state === 'more-failed' && !refused) {
      refused = true
      return fail('unavailable')
    }
    return ok(pageOf(filterByTitle(items, search), after ?? 0, limit))
  }
  return { first: pageOf(filterByTitle(items, query), 0), load }
}
