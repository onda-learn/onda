import { useFormatter, useTranslations } from 'next-intl'
import type { LessonToReview } from '@/features/lessons/services/lesson-review'

// The profile section an admin sees: the shared lessons that wait, the oldest first. Each opens its review screen.
export function LessonsToReview({
  lessons,
  reviewHref = (id: string) => `/lessons/${id}/review`,
}: {
  lessons: LessonToReview[]
  reviewHref?: (id: string) => string
}) {
  const t = useTranslations('lessonReview')
  const format = useFormatter()
  return (
    <section aria-labelledby="to-review-title" className="mt-8">
      <h2 id="to-review-title" className="text-lg font-bold">
        {t('listTitle')}
      </h2>
      {lessons.length === 0 ? (
        <p className="mt-3 text-base">{t('listEmpty')}</p>
      ) : (
        <ul className="mt-2">
          {lessons.map((l) => {
            const date = format.dateTime(new Date(l.sharedAt), { dateStyle: 'medium' })
            return (
              <li key={l.id} className="border-t border-line">
                <a href={reviewHref(l.id)} className="block py-3">
                  <span className={`block text-base break-words ${l.title ? 'font-bold' : 'text-muted'}`}>
                    {l.title || t('untitled')}
                  </span>
                  <span className="block text-sm text-muted break-words">
                    {l.isUpdate && `${t('update')} · `}
                    {l.author ? t('sharedBy', { author: l.author, date }) : t('sharedOn', { date })}
                  </span>
                </a>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
