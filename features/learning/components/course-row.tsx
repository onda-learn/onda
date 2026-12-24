import { useTranslations } from 'next-intl'
import type { Course } from '@/features/learning/components/lesson-list'
import { CourseArt } from '@/features/learning/components/course-art'

// The published courses, one card each in a row that scrolls sideways by touch and by keyboard (E06-REQ-09.1).
// The list keeps course order. With no course the row is absent. A course never locks a lesson.
export function CourseRow({ courses, heading }: { courses: Course[]; heading: 'courses' | 'featured' }) {
  const t = useTranslations('home')
  const map = useTranslations('courseMap')
  if (courses.length === 0) return null
  return (
    <section aria-labelledby={heading} className="mb-6 wide:col-start-2">
      <h2 id={heading} className="mb-2 text-lg font-extrabold">
        {t(heading)}
      </h2>
      <ul
        aria-labelledby={heading}
        className="-mx-2 flex snap-x snap-mandatory gap-3 overflow-x-auto px-2 pb-3 pt-1 wide:snap-none wide:flex-wrap wide:overflow-visible"
      >
        {courses.map((c) => (
          <li key={c.id} className="w-40 shrink-0 snap-start wide:w-[calc(50%-0.375rem)]">
            <a
              href={c.href}
              className="flex h-full flex-col rounded-lg border-2 border-line p-3 shadow-[0_3px_var(--color-lip)]"
            >
              <CourseArt theme={c.theme} cover={c.cover} className="mb-2 aspect-[16/10] w-full" />
              <span className="break-words font-extrabold leading-tight">{c.title}</span>
              <span className="mt-1 text-sm text-muted">{map('progress', { done: c.done, total: c.total })}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
