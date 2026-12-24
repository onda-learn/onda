'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { CourseArt } from '@/features/learning/components/course-art'
import type { Course } from '@/features/learning/components/lesson-list'
import { courseState } from '@/features/learning/course-state'
import { filterByTitle } from '@/features/learning/filter-by-title'
import { ScreenHeading } from '@/features/shared/components/screen-heading'
import { StateNotice } from '@/features/shared/components/state-notice'
import { Input } from '@/features/shared/components/ui/input'

// What a cover card needs. `done` and `total` count the course's stops (E13-REQ-30).
export type ExploreCourse = Pick<Course, 'id' | 'title' | 'theme' | 'cover' | 'started' | 'done' | 'total' | 'href'>

function State({ c }: { c: ExploreCourse }) {
  const t = useTranslations('explore')
  const map = useTranslations('courseMap')
  const state = courseState(c.done, c.total)
  if (state === 'done') {
    return (
      <span className="flex items-center gap-2 text-sm font-bold text-muted">
        <span
          className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-sm text-white"
          aria-hidden
        >
          ✓
        </span>
        {t('done')}
      </span>
    )
  }
  if (state === 'new' && !c.started) return <span className="text-sm text-muted">{t('stops', { total: c.total })}</span>
  return (
    <span className="flex flex-col gap-1.5">
      <span className="text-sm text-muted">{map('progress', { done: c.done, total: c.total })}</span>
      <span className="h-1.5 overflow-hidden rounded-full bg-track" aria-hidden>
        <span
          className="block h-full rounded-full bg-progress"
          style={{ width: `${Math.round((c.done / c.total) * 100)}%` }}
        />
      </span>
    </span>
  )
}

// Every course the member can read, as cover cards, with a search by title over the cards the page holds (E13-REQ-30, 31).
export function ExploreView({ courses, initialQuery = '' }: { courses: ExploreCourse[]; initialQuery?: string }) {
  const t = useTranslations('explore')
  const [query, setQuery] = useState(initialQuery)
  const shown = filterByTitle(courses, query)
  return (
    <>
      <ScreenHeading title={t('title')} />
      {courses.length === 0 ? (
        <StateNotice>{t('none')}</StateNotice>
      ) : (
        <>
          <Input
            type="search"
            aria-label={t('search')}
            placeholder={t('search')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="mb-5"
          />
          {shown.length === 0 ? (
            <StateNotice>{t('noMatch')}</StateNotice>
          ) : (
            <ul className="grid grid-cols-2 gap-3 wide:grid-cols-3 wide:gap-4 min-[1100px]:grid-cols-4">
              {shown.map((c) => (
                <li key={c.id}>
                  <a
                    href={c.href}
                    className="flex h-full flex-col overflow-hidden rounded-lg border-2 border-line shadow-[0_3px_var(--color-lip)]"
                  >
                    <CourseArt theme={c.theme} cover={c.cover} className="aspect-[16/10] w-full rounded-none" />
                    <span className="flex flex-1 flex-col justify-between gap-2 p-3">
                      <span className="line-clamp-2 break-words font-extrabold leading-tight">{c.title}</span>
                      <State c={c} />
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  )
}
