import { useTranslations } from 'next-intl'
import { SlideCard } from '@/features/learning/components/slide-card'
import type { DraftView } from '@/features/lessons/services/draft-view'

// The draft as a learner would see it, and the answer key beside each question (E11-REQ-26). Read-only in this story.
export function DraftPanel({ draft }: { draft: DraftView }) {
  const t = useTranslations('draft')
  const blank = !draft.title && !draft.goal && draft.slides.length === 0 && draft.questions.length === 0
  if (blank) return <p className="text-base text-muted">{t('empty')}</p>
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h2 className={`text-xl font-extrabold break-words ${draft.title ? '' : 'text-muted'}`}>{draft.title || t('untitled')}</h2>
        <p className="mt-1 text-sm font-bold text-muted">{t('goal')}</p>
        <p className={`text-base break-words ${draft.goal ? '' : 'text-muted'}`}>{draft.goal || t('noGoal')}</p>
      </header>

      <section aria-labelledby="draft-slides" className="flex flex-col gap-3">
        <h3 id="draft-slides" className="text-lg font-bold">{t('slides')}</h3>
        {draft.slides.length === 0 ? (
          <p className="text-base text-muted">{t('noSlides')}</p>
        ) : (
          <ol className="flex flex-col gap-3">
            {draft.slides.map((slide, i) => (
              <li key={slide.id} className="flex flex-col rounded-lg border border-line p-4" aria-label={`${i + 1}/${draft.slides.length}`}>
                <SlideCard slide={slide} />
              </li>
            ))}
          </ol>
        )}
      </section>

      <section aria-labelledby="draft-quiz" className="flex flex-col gap-3">
        <h3 id="draft-quiz" className="text-lg font-bold">{t('quiz')}</h3>
        {draft.questions.length === 0 ? (
          <p className="text-base text-muted">{t('noQuiz')}</p>
        ) : (
          <ol className="flex flex-col gap-4">
            {draft.questions.map((q, i) => (
              <li key={q.id} className="rounded-lg border border-line p-4">
                <p className="text-sm font-bold text-muted">{t('question', { n: i + 1 })}</p>
                <p className="text-base font-bold break-words">{q.prompt}</p>
                <ul className="mt-2 flex flex-col gap-2">
                  {q.choices.map((c) => (
                    <li key={c.id} data-correct={c.correct || undefined} className={`rounded-md p-3 ${c.correct ? 'bg-success text-success-ink' : 'bg-tile'}`}>
                      <p className="text-base break-words">
                        {c.text}
                        {c.correct && <span className="ml-2 text-sm font-bold">{t('correct')}</span>}
                      </p>
                      {c.explanation && <p className="mt-1 text-sm break-words">{c.explanation}</p>}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}
