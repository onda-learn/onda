import { memberPage } from '@/features/access/components/member-page'
import { Unavailable } from '@/features/access/components/unavailable'
import { MayEntry } from '@/features/companion/components/may-entry'
import { ReviewEmptyView } from '@/features/learning/components/review-empty-view'
import { ReviewListView } from '@/features/learning/components/review-list-view'
import { listReview } from '@/features/learning/services/lesson-reads'
import { reviewSession } from '@/server/privileged/review-records-server'
import { ScreenShell } from '@/features/shared/components/screen-shell'

// The member's own attempts, grouped by lesson. Nobody else reads them (AD-7).
export default async function Page() {
  return memberPage(async ({ client, memberId }) => {
    const [review, daily] = await Promise.all([listReview(client, memberId), reviewSession(client, memberId)])
    if (!review.success) return <Unavailable />
    // A failed read of today's session leaves out the invitation; the list stands.
    const hasDaily = daily.success && daily.data.length > 0
    return (
      <ScreenShell nav={{ current: 'review' }}>
        <MayEntry from="review" />
        {review.data.length === 0 && !hasDaily ? (
          <ReviewEmptyView lessonsHref="/lessons" />
        ) : (
          <ReviewListView
            lessonsHref="/lessons"
            dailyHref={hasDaily ? '/review/daily' : undefined}
            lessons={review.data.map((l) => ({
              id: l.lessonId,
              title: l.title,
              questions: l.questions.map((q) => ({ ...q, href: `/review/${q.id}` })),
            }))}
          />
        )}
      </ScreenShell>
    )
  })
}
