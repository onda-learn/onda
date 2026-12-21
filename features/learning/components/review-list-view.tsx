import { useTranslations } from 'next-intl'
import { Footer, QuietAction } from '@/features/shared/components/actions'
import { ScreenHeading } from '@/features/shared/components/screen-heading'

export type ReviewListLesson = { id: string; title: string; questions: { id: string; prompt: string; href: string }[] }

// The lessons with attempts and the questions the member answered, each a way into a fresh try.
export function ReviewListView({ lessons, lessonsHref }: { lessons: ReviewListLesson[]; lessonsHref: string }) {
  const t = useTranslations('review')
  return (
    <>
      <ScreenHeading title={t('tag')} intro={t('listIntro')} />
      <div className="flex flex-col gap-6">
        {lessons.map((l) => (
          <section key={l.id} aria-labelledby={`review-${l.id}`}>
            <h2 id={`review-${l.id}`} className="mb-2 text-label font-extrabold uppercase tracking-[1.35px] text-primary">{l.title}</h2>
            <ul className="flex flex-col gap-2">
              {l.questions.map((q) => (
                <li key={q.id}>
                  <a href={q.href} className="flex min-h-14 items-center rounded-lg border-2 border-line px-4 py-2 font-semibold shadow-[0_3px_var(--color-lip)]">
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
