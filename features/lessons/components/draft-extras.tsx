import { useTranslations } from 'next-intl'
import type { DraftFlashcard, DraftNote } from '@/features/lessons/services/lesson-extras'

// Apart from the rest of the lesson: Mây may save these before the draft has a title or a slide.
// `notesHint` says who reads the notes, in the words of whoever looks.
export function DraftExtras({
  flashcards,
  notes,
  notesHint,
  heading: Heading = 'h3',
}: {
  flashcards: DraftFlashcard[]
  notes: DraftNote[]
  notesHint: string
  heading?: 'h2' | 'h3'
}) {
  const t = useTranslations('draft')
  const review = useTranslations('dailyReview')
  return (
    <>
      {flashcards.length > 0 && (
        <section aria-labelledby="draft-flashcards" className="flex flex-col gap-3">
          <Heading id="draft-flashcards" className="text-lg font-bold">
            {t('flashcards')}
          </Heading>
          <ol className="flex flex-col gap-3">
            {flashcards.map((card) => (
              <li key={card.id} className="flex flex-col gap-2 rounded-lg border border-line p-4">
                <p className="text-base font-bold break-words whitespace-pre-wrap">{card.front}</p>
                <div className="rounded-md bg-hint p-3">
                  <p className="text-sm font-bold text-primary">{review('answer')}</p>
                  <p className="text-base break-words whitespace-pre-wrap">{card.back}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}
      {notes.length > 0 && (
        <section aria-labelledby="draft-notes" className="flex flex-col gap-3">
          <div>
            <Heading id="draft-notes" className="text-lg font-bold">
              {t('notes')}
            </Heading>
            <p className="text-sm text-muted">{notesHint}</p>
          </div>
          <ul className="flex flex-col gap-3">
            {notes.map((note) => (
              <li key={note.id} className="rounded-lg border border-line p-4">
                <p className="text-base break-words whitespace-pre-wrap">{note.text}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
