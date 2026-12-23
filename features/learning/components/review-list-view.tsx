import { useTranslations } from 'next-intl'
import { ReviewInvite } from '@/features/learning/components/review-invite'
import { Footer, QuietAction } from '@/features/shared/components/actions'
import { ScreenHeading } from '@/features/shared/components/screen-heading'
import { StateNotice } from '@/features/shared/components/state-notice'

export type ReviewListLesson = { id: string; title: string; questions: { id: string; prompt: string; href: string }[] }

// Today's review first: an invitation when items wait, a plain line when none do (E09-REQ-23). Below it, the lessons
// with attempts and the questions the member answered, each a way into a fresh try.
export function ReviewListView({
  lessons,
  lessonsHref,
  dailyHref,
}: {
  lessons: ReviewListLesson[]
  lessonsHref: string
  dailyHref?: string
}) {
  const t = useTranslations('review')
  const td = useTranslations('dailyReview')
  return (
    <>
      <ScreenHeading title={t('tag')} />
      {dailyHref ? (
        <ReviewInvite href={dailyHref} />
      ) : (
        <div className="mb-6">
          <StateNotice title={td('nothingDue')}>{td('nothingDueBody')}</StateNotice>
        </div>
      )}
      <div className="flex flex-col gap-6">
        {lessons.map((l) => (
          <section key={l.id} aria-labelledby={`review-${l.id}`}>
            <h2 id={`review-${l.id}`} className="mb-2 text-sm font-extrabold uppercase tracking-wide text-primary">
              {l.title}
            </h2>
            <ul className="flex flex-col gap-2">
              {l.questions.map((q) => (
                <li key={q.id}>
                  <a
                    href={q.href}
                    className="flex min-h-14 items-center rounded-lg border-2 border-line px-4 py-2 font-semibold shadow-[0_3px_var(--color-lip)]"
                  >
                    {q.prompt}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <Footer>
        <QuietAction href={lessonsHref}>{t('browse')}</QuietAction>
      </Footer>
    </>
  )
}
