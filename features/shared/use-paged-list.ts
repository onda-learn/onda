'use client'

import { useCallback, useEffect, useEffectEvent, useReducer, useState } from 'react'
import { useLearningFailure } from '@/features/learning/use-learning-failure'
import { MAX_RETURN, type LoadPage, type Paged, type PageRequest } from '@/features/shared/paged'
import { fail } from '@/server/result'

// The wait after the last key before a search is sent.
const DEBOUNCE = 300

type Read<C> = {
  id: number
  // `more` appends. The others replace the rows.
  kind: 'search' | 'more' | 'return'
  request: PageRequest<C>
  delay: number
  y?: number
}

export type PagedState<T, C> = {
  query: string
  // The query the rows belong to.
  loadedQuery: string
  items: T[]
  next: C | null
  // The one read under way. An answer for any other id is late and is dropped.
  pending: Read<C> | null
  failed: Read<C> | null
  lastId: number
  scrollTo: number | null
}

export type PagedEvent<T, C> =
  | { type: 'type'; query: string }
  | { type: 'more' }
  | { type: 'retry' }
  | { type: 'return'; query: string; count: number; y: number }
  | { type: 'loaded'; id: number; page: Paged<T, C> }
  | { type: 'failed'; id: number }

export function startPagedList<T, C>(first: Paged<T, C>, query = ''): PagedState<T, C> {
  return {
    query,
    loadedQuery: query,
    items: first.items,
    next: first.next,
    pending: null,
    failed: null,
    lastId: 0,
    scrollTo: null,
  }
}

function ask<T, C>(state: PagedState<T, C>, read: Omit<Read<C>, 'id'>): PagedState<T, C> {
  const id = state.lastId + 1
  return { ...state, pending: { ...read, id }, failed: null, lastId: id }
}

export function pagedList<T extends { id: string }, C>(
  state: PagedState<T, C>,
  event: PagedEvent<T, C>,
): PagedState<T, C> {
  switch (event.type) {
    case 'type': {
      const request = { search: event.query, after: null }
      return ask({ ...state, query: event.query }, { kind: 'search', request, delay: DEBOUNCE })
    }
    case 'more': {
      if (state.pending || state.failed || state.next === null) return state
      const request = { search: state.loadedQuery, after: state.next }
      return ask(state, { kind: 'more', request, delay: 0 })
    }
    case 'retry':
      return state.failed ? ask(state, { ...state.failed, delay: 0 }) : state
    case 'return': {
      const limit = Math.min(event.count, MAX_RETURN) || undefined
      const request = { search: event.query, after: null, limit }
      return ask({ ...state, query: event.query }, { kind: 'return', request, delay: 0, y: event.y })
    }
    case 'failed': {
      const read = state.pending
      if (!read || event.id !== read.id) return state
      const failed = { ...state, pending: null, failed: read }
      // Rows of the old query would pass for matches of the new one.
      return read.kind === 'more' ? failed : { ...failed, items: [], next: null, loadedQuery: read.request.search }
    }
    case 'loaded': {
      const read = state.pending
      if (!read || event.id !== read.id) return state
      let { items } = event.page
      if (read.kind === 'more') {
        const held = new Set(state.items.map((i) => i.id))
        items = [...state.items, ...items.filter((i) => !held.has(i.id))]
      }
      return {
        ...state,
        items,
        next: event.page.next,
        loadedQuery: read.request.search,
        pending: null,
        scrollTo: read.y ?? state.scrollTo,
      }
    }
  }
}

type Place = { query: string; count: number; y: number }

// Where the member is. A return that has not ended keeps the place it was going to.
export function placeOf<T, C>(state: PagedState<T, C>, scrollY: number): Place {
  const read = state.pending ?? state.failed
  if (read?.kind === 'return')
    return { query: read.request.search, count: read.request.limit ?? 0, y: read.y ?? scrollY }
  return { query: state.loadedQuery, count: state.items.length, y: scrollY }
}

// The saved place, removed as it is read. Null when there is none or storage is closed.
function takePlace(key: string): Place | null {
  try {
    const raw = sessionStorage.getItem(key)
    sessionStorage.removeItem(key)
    return raw ? (JSON.parse(raw) as Place) : null
  } catch {
    return null
  }
}

// A long list read page by page, with a search on the server. Links out of it load a new page, so it saves the member's
// place on the way out and reads it back when they return with Back.
export function usePagedList<T extends { id: string }, C>(
  first: Paged<T, C>,
  load: LoadPage<T, C>,
  storageKey: string,
  initialQuery = '',
) {
  const [state, dispatch] = useReducer(pagedList<T, C>, null, () => startPagedList(first, initialQuery))
  const [none] = useState(() => first.items.length === 0 && !initialQuery)
  const toFailure = useLearningFailure()

  const read = useEffectEvent(async ({ id, request }: Read<C>) => {
    const result = await load(request).catch(() => fail('unavailable'))
    if (result.success) dispatch({ type: 'loaded', id, page: result.data })
    else if (!toFailure(result.error)) dispatch({ type: 'failed', id })
  })
  const { pending, scrollTo } = state
  useEffect(() => {
    if (!pending) return
    const timer = setTimeout(() => void read(pending), pending.delay)
    return () => clearTimeout(timer)
  }, [pending])

  useEffect(() => {
    const place = takePlace(storageKey)
    const arrival = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
    if (place && arrival?.type === 'back_forward') dispatch({ type: 'return', ...place })
  }, [storageKey])

  const save = useEffectEvent(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(placeOf(state, window.scrollY)))
    } catch {}
  })
  useEffect(() => {
    const leave = () => save()
    window.addEventListener('pagehide', leave)
    return () => window.removeEventListener('pagehide', leave)
  }, [])

  useEffect(() => {
    if (scrollTo !== null) window.scrollTo(0, scrollTo)
  }, [scrollTo])

  return {
    query: state.query,
    items: state.items,
    // Nothing to search: the first page of the whole list was empty.
    none,
    hasMore: state.next !== null,
    loading: state.pending !== null,
    failed: state.failed !== null,
    type: useCallback((query: string) => dispatch({ type: 'type', query }), []),
    loadMore: useCallback(() => dispatch({ type: 'more' }), []),
    retry: useCallback(() => dispatch({ type: 'retry' }), []),
  }
}
