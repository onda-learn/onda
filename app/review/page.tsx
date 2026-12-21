import { Unavailable, memberPage } from '@/features/access/components/member-page'
import { ReviewEmptyView } from '@/features/learning/components/review-empty-view'
import { ReviewListView } from '@/features/learning/components/review-list-view'
import { listReview } from '@/features/learning/services/lesson-reads'
import { ScreenShell } from '@/features/shared/components/screen-shell'

// The member's own attempts, grouped by lesson. Nobody else reads them (AD-7).
export default async function Page() {
  return memberPage(async ({ client, memberId }) => {
    const review = await listReview(client, memberId)
    if (!review.success) return <Unavailable />
    return (
      <ScreenShell nav={{ current: 'review' }}>
        {review.data.length === 0 ? (
          <ReviewEmptyView lessonsHref="/lessons" />
        ) : (
          <ReviewListView
            lessonsHref="/lessons"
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
