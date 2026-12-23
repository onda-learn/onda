import { redirect } from 'next/navigation'
import { memberPage } from '@/features/access/components/member-page'
import { Unavailable } from '@/features/access/components/unavailable'
import { DailyReviewSession, type SessionCard } from '@/features/learning/components/daily-review-session'
import { replayLinks } from '@/features/learning/services/review-reads'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { reviewSession } from '@/server/privileged/review-records-server'

// Today's review: at most three items, read again on every visit, so a reload shows only what is left (E09-REQ-24).
export default async function Page() {
  return memberPage(async ({ client, memberId }) => {
    const session = await reviewSession(client, memberId)
    if (!session.success) return <Unavailable />
    if (session.data.length === 0) redirect('/review')
    const links = await replayLinks(client, session.data)
    if (!links.success) return <Unavailable />
    const cards = session.data.map<SessionCard>((c) =>
      c.kind === 'flashcard'
        ? { itemId: c.itemId, kind: 'flashcard', front: c.front, back: c.back }
        : {
            itemId: c.itemId,
            kind: 'question',
            questionId: c.question.id,
            prompt: c.question.prompt,
            choices: c.question.choices,
            replayHref: links.data.get(c.question.id) ?? `/lessons/${c.lessonId}/1?from=review`,
          },
    )
    return (
      <ScreenShell exitHref="/lessons">
        <DailyReviewSession key={cards.map((c) => c.itemId).join()} cards={cards} lessonsHref="/lessons" />
      </ScreenShell>
    )
  })
}
