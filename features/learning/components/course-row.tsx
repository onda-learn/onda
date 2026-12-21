import Image from 'next/image'
import { useTranslations } from 'next-intl'
import type { Course } from '@/features/learning/components/lesson-list'
import type { Theme } from '@/features/learning/theme'

// One landmark of each theme stands for its course. The artwork is decorative; the text names the course.
const ART: Record<Theme, string> = { islands: 'islands/palm', mountains: 'mountains/camp', space: 'space/luna' }

// The published courses, one card each in a row that scrolls sideways by touch and by keyboard (E06-REQ-09.1).
// The list keeps course order. With no course the row is absent. A course never locks a lesson.
export function CourseRow({ courses }: { courses: Course[] }) {
  const t = useTranslations('home')
  const map = useTranslations('courseMap')
  if (courses.length === 0) return null
  return (
    <section aria-labelledby="home-courses" className="mb-6 wide:col-start-2">
      <h2 id="home-courses" className="sr-only">
        {t('courses')}
      </h2>
      <ul aria-labelledby="home-courses" className="-mx-2 flex snap-x snap-mandatory gap-3 overflow-x-auto px-2 pb-3 pt-1 wide:snap-none wide:flex-wrap wide:overflow-visible">
        {courses.map((c) => (
          <li key={c.id} className="w-40 shrink-0 snap-start wide:w-[calc(50%-0.375rem)]">
            <a href={c.href} className="flex h-full flex-col rounded-lg border-2 border-line p-3 shadow-[0_3px_var(--color-lip)]">
              <span className="mb-2 flex h-16 items-center justify-center rounded-md bg-tile">
                <Image src={`/journey/${ART[c.theme]}.svg`} alt="" width={56} height={56} unoptimized className="h-14 w-auto" />
              </span>
              <span className="break-words font-extrabold leading-tight">{c.title}</span>
              <span className="mt-1 text-sm text-muted">{map('progress', { done: c.done, total: c.total })}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
