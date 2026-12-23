import { memberPage } from '@/features/access/components/member-page'
import { lessonFailure } from '@/features/learning/components/lesson-failure'
import { LessonQuizActivity } from '@/features/learning/components/lesson-quiz-activity'
import { ReviewNotAnsweredView } from '@/features/learning/components/review-not-answered-view'
import type { EarlierAnswer } from '@/features/learning/components/quiz-view'
import { getReviewQuestion } from '@/features/learning/services/lesson-reads'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { explainEarlier } from '@/server/privileged/learning-records-server'

// The question comes first, unanswered. The member's last answer waits behind a reveal (E01-REQ-17.1).
export default async function Page({ params }: { params: Promise<{ questionId: string }> }) {
  const { questionId } = await params
  return memberPage(async ({ client, memberId }) => {
    const found = await getReviewQuestion(client, memberId, questionId)
    if (!found.success) return lessonFailure(found.error)
    const { question, earlierChoiceId, lessonId, activityId, replayPosition } = found.data

    if (!earlierChoiceId) {
      return (
        <ScreenShell exitHref="/lessons">
          <ReviewNotAnsweredView lessonHref={`/lessons/${lessonId}`} />
        </ScreenShell>
      )
    }

    const explained = await explainEarlier(client, memberId, questionId)
    const index = question.choices.findIndex((c) => c.id === earlierChoiceId)
    const earlier: EarlierAnswer | undefined =
      explained.success && index >= 0
        ? { index, correct: explained.data.isCorrect, feedback: explained.data.explanation }
        : undefined

    return (
      <ScreenShell exitHref="/lessons">
        <LessonQuizActivity
          mode="review"
          questionId={question.id}
          prompt={question.prompt}
          choices={question.choices}
          questionIndex={1}
          questionCount={1}
          activityId={activityId}
          replayHref={`/lessons/${lessonId}/${replayPosition}`}
          nextHref="/review"
          earlier={earlier}
        />
      </ScreenShell>
    )
  })
}
