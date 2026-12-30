'use client'

import { useState } from 'react'
import { LessonSearchList } from '@/features/learning/components/lesson-search-list'
import { fakeList, repeated } from '../_lib/fake-list'
import { flat } from './_data/flat'

export function MockLessons({ state }: { state: string }) {
  const query = state === 'no-match' ? 'zzz' : ''
  const [list] = useState(() => fakeList(state === 'none' ? [] : repeated(flat, 4), state, query))
  return <LessonSearchList first={list.first} load={list.load} initialQuery={query} />
}
