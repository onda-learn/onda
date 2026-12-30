import { memberPage } from '@/features/access/components/member-page'
import { lessonFailure } from '@/features/learning/components/lesson-failure'
import {
  approveLessonAction,
  declineLessonAction,
  removeLessonAsAdminAction,
} from '@/features/lessons/actions/lesson-review-mutation-actions'
import { imageUrlsBySlide } from '@/features/learning/services/slide-image-reads'
import { LessonReviewScreen } from '@/features/lessons/components/lesson-review-screen'
import { readLessonForReview } from '@/features/lessons/services/lesson-review'
import { ScreenShell } from '@/features/shared/components/screen-shell'

// An admin reads a shared or published lesson with its answer keys and answers it. A member who is not an admin
// gets the not-available screen: the database decides, on every request (E11-REQ-56).
export default async function Page({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await params
  return memberPage(async ({ client, memberId }) => {
    const found = await readLessonForReview(client, memberId, lessonId)
    if (!found.success) return lessonFailure(found.error === 'forbidden' ? 'not_found' : found.error)
    // The same signed links as the learner screen: the admin judges the lesson as a learner reads it.
    const imageUrls = await imageUrlsBySlide(
      client,
      memberId,
      lessonId,
      found.data.view.activities.flatMap((a) => (a.kind === 'slides' ? a.slides : [])),
    )
    return (
      <ScreenShell exitHref="/lessons">
        <LessonReviewScreen
          lesson={found.data.view}
          keys={found.data.keys}
          flashcards={found.data.flashcards}
          notes={found.data.notes}
          references={found.data.references}
          waiting={found.data.waiting}
          version={found.data.version}
          isUpdate={found.data.isUpdate}
          imageUrls={imageUrls}
          actions={{ approve: approveLessonAction, decline: declineLessonAction, remove: removeLessonAsAdminAction }}
          learnerHref={`/lessons/${lessonId}`}
        />
      </ScreenShell>
    )
  })
}
