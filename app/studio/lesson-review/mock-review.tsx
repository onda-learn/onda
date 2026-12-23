'use client'

import { LessonReviewScreen } from '@/features/lessons/components/lesson-review-screen'
import { ok } from '@/server/result'

// The studio runs no action: every answer succeeds and goes back to the studio's profile.
export function MockLessonReview(
  props: Omit<React.ComponentProps<typeof LessonReviewScreen>, 'actions' | 'learnerHref' | 'backHref'>,
) {
  const done = async () => ok(null)
  return (
    <LessonReviewScreen
      {...props}
      actions={{ approve: done, decline: done, remove: done }}
      learnerHref="/studio/video"
      backHref="/studio/profile?state=review-list"
    />
  )
}
