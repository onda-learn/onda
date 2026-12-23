'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import type { LessonListItem } from '@/features/learning/components/lesson-list'
import { filterByTitle } from '@/features/learning/filter-by-title'
import { ScreenHeading } from '@/features/shared/components/screen-heading'
import { StateNotice } from '@/features/shared/components/state-notice'
import { Input } from '@/features/shared/components/ui/input'

// A lesson with the readable courses that hold it. A course name opens its map (E13-REQ-33).
export type SearchLesson = LessonListItem & { courses: { id: string; title: string; href: string }[] }

function State({ l }: { l: SearchLesson }) {
  const t = useTranslations('lessonList')
  if (l.done) {
    return (
      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-sm text-white">
        <span aria-hidden>✓</span>
        <span className="sr-only">{t('done')}</span>
      </span>
    )
  }
  if (l.completed === 0) return null
  return (
    <span className="shrink-0 text-sm font-bold text-muted">
      <span aria-hidden>
        {l.completed}/{l.activityCount}
      </span>
      <span className="sr-only">{t('progress', { done: l.completed, total: l.activityCount })}</span>
    </span>
  )
}

// One flat list of every lesson the member can read, with a search by title (E13-REQ-33, 34).
export function LessonSearchList({ lessons, initialQuery = '' }: { lessons: SearchLesson[]; initialQuery?: string }) {
  const t = useTranslations('lessonList')
  const [query, setQuery] = useState(initialQuery)
  const shown = filterByTitle(lessons, query)
  return (
    <>
      <ScreenHeading title={t('title')} />
      {lessons.length === 0 ? (
        <StateNotice title={t('emptyTitle')}>{t('emptyBody')}</StateNotice>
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
            <ul className="flex flex-col gap-2 wide:grid wide:grid-cols-2 wide:gap-3 min-[1100px]:grid-cols-3">
              {shown.map((l) => (
                <li
                  key={l.id}
                  className="flex flex-col rounded-lg border-2 border-line shadow-[0_3px_var(--color-lip)]"
                >
                  <a href={l.href} className="flex min-h-14 items-center justify-between gap-3 px-4 py-2">
                    <span className="font-semibold">{l.title}</span>
                    <State l={l} />
                  </a>
                  {l.courses.length > 0 && (
                    <ul className="flex flex-wrap gap-x-3 px-4 pb-2 text-sm">
                      {l.courses.map((c) => (
                        <li key={c.id}>
                          <a href={c.href} className="inline-flex min-h-11 items-center font-bold text-primary">
                            {c.title}
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  )
}
