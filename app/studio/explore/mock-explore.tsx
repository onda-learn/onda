'use client'

import { useState } from 'react'
import { ExploreView } from '@/features/learning/components/explore-view'
import { fakeList, repeated } from '../_lib/fake-list'
import { few, many } from './_data/courses'

const coursesOf = (state: string) => (state === 'none' ? [] : state === 'few' ? few : repeated(many, 4))

export function MockExplore({ state }: { state: string }) {
  const query = state === 'no-match' ? 'zzz' : ''
  const [list] = useState(() => fakeList(coursesOf(state), state, query))
  return <ExploreView first={list.first} load={list.load} initialQuery={query} />
}
