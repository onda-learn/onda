import { useTranslations } from 'next-intl'
import type { Theme } from '@/features/learning/theme'
import { QuietAction } from '@/features/shared/components/actions'
import { ScreenHeading } from '@/features/shared/components/screen-heading'
import { StateNotice } from '@/features/shared/components/state-notice'

// `completed` counts the member's completed activities; `done`: they completed every one (E05-REQ-02.1).
export type LessonListItem = { id: string; title: string; activityCount: number; completed: number; href: string; done: boolean }
export type Lecture = { id: string; title: string; lessons: LessonListItem[] }
// `done` and `total` count the course's stops; `href` opens its map.
export type Course = { id: string; title: string; theme: Theme; lectures: Lecture[]; done: number; total: number; href: string }

function Lessons({ items }: { items: LessonListItem[] }) {
  const t = useTranslations('lessonList')
  return (
    <ul className="flex flex-col gap-2">
      {items.map((l) => (
        <li key={l.id}>
          <a href={l.href} className="flex min-h-14 flex-col justify-center rounded-lg border-2 border-line px-4 py-2 shadow-[0_3px_var(--color-lip)]">
            <span className="font-semibold">{l.title}</span>
            <span className="text-support text-muted">{t('activities', { count: l.activityCount })}</span>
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
            <h2 id={`course-${c.id}`} className="text-xl font-extrabold tracking-[-0.5px]">{c.title}</h2>
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="text-support font-bold text-muted">{map('progress', { done: c.done, total: c.total })}</p>
              <QuietAction href={c.href}>{t('openMap')}</QuietAction>
            </div>
            <div className="flex flex-col gap-5">
              {c.lectures.map((lec) => (
                <div key={lec.id}>
                  <h3 className="mb-2 text-label font-extrabold uppercase tracking-[1.35px] text-primary">{lec.title}</h3>
                  <Lessons items={lec.lessons} />
                </div>
              ))}
            </div>
          </section>
        ))}
        {otherLessons.length > 0 && (
          <section aria-labelledby="other-lessons">
            <h2 id="other-lessons" className="mb-3 text-xl font-extrabold tracking-[-0.5px]">{t('otherLessons')}</h2>
            <Lessons items={otherLessons} />
          </section>
        )}
      </div>
    </>
  )
}
