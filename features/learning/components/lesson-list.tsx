import { useTranslations } from 'next-intl'
import type { Theme } from '@/features/learning/theme'
import { QuietAction } from '@/features/shared/components/actions'
import { ScreenHeading } from '@/features/shared/components/screen-heading'
import { StateNotice } from '@/features/shared/components/state-notice'

// `completed` counts the member's completed activities; `done`: they completed every one (E05-REQ-02.1).
export type LessonListItem = { id: string; title: string; activityCount: number; completed: number; href: string; done: boolean }
export type Lecture = { id: string; title: string; lessons: LessonListItem[] }
// `done` and `total` count the course's stops; `href` opens its map. `cover` is an optional image URL; without one the theme artwork shows.
export type Course = { id: string; title: string; theme: Theme; cover?: string; lectures: Lecture[]; done: number; total: number; href: string }

// Finished: a check. Started: how far. Not started: nothing.
function LessonState({ l }: { l: LessonListItem }) {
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
      <span aria-hidden>{l.completed}/{l.activityCount}</span>
      <span className="sr-only">{t('progress', { done: l.completed, total: l.activityCount })}</span>
    </span>
  )
}

function Lessons({ items }: { items: LessonListItem[] }) {
  return (
    <ul className="flex flex-col gap-2 wide:grid wide:grid-cols-2 wide:gap-3 min-[1100px]:grid-cols-3">
      {items.map((l) => (
        <li key={l.id}>
          <a href={l.href} className="flex min-h-14 items-center justify-between gap-3 rounded-lg border-2 border-line px-4 py-2 shadow-[0_3px_var(--color-lip)]">
            <span className="font-semibold">{l.title}</span>
            <LessonState l={l} />
          </a>
        </li>
      ))}
    </ul>
  )
}

// Published courses in order, then the lessons that belong to no course. A course never locks a lesson.
export function LessonList({ courses, otherLessons }: { courses: Course[]; otherLessons: LessonListItem[] }) {
  const t = useTranslations('lessonList')
  const map = useTranslations('courseMap')
  if (courses.length === 0 && otherLessons.length === 0) {
    return (
      <>
        <ScreenHeading title={t('title')} />
        <StateNotice title={t('emptyTitle')}>{t('emptyBody')}</StateNotice>
      </>
    )
  }
  return (
    <>
      <ScreenHeading title={t('title')} />
      <div className="flex flex-col gap-7">
        {courses.map((c) => (
          <section key={c.id} aria-labelledby={`course-${c.id}`}>
            <h2 id={`course-${c.id}`} className="text-lg font-extrabold">{c.title}</h2>
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-muted">{map('progress', { done: c.done, total: c.total })}</p>
              <QuietAction href={c.href}>{t('openMap')}</QuietAction>
            </div>
            <div className="flex flex-col gap-5 wide:gap-6">
              {c.lectures.map((lec) => (
                <div key={lec.id}>
                  <h3 className="mb-2 text-sm font-extrabold uppercase tracking-wide text-primary">{lec.title}</h3>
                  <Lessons items={lec.lessons} />
                </div>
              ))}
            </div>
          </section>
        ))}
        {otherLessons.length > 0 && (
          <section aria-labelledby="other-lessons">
            <h2 id="other-lessons" className="mb-3 text-lg font-extrabold">{t('otherLessons')}</h2>
            <Lessons items={otherLessons} />
          </section>
        )}
      </div>
    </>
  )
}
