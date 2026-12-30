import type { Result } from '@/server/result'

// One page of a long list. `next` is the sort key of its last row, or null when nothing follows.
export type Paged<T, C> = { items: T[]; next: C | null }

// Reads one page. `limit` is larger than a page only when the screen returns to where the member left it.
export type PageRequest<C> = { search: string; after: C | null; limit?: number }
export type LoadPage<T, C> = (request: PageRequest<C>) => Promise<Result<Paged<T, C>>>

// A return reads at most this many rows at once.
export const MAX_RETURN = 300

// The longest search the server accepts.
export const MAX_SEARCH = 200
