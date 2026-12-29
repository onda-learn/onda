import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { z } from 'zod'
import { memberPage } from '@/features/access/components/member-page'
import { CourseQuizDone } from '@/features/learning/components/course-quiz-done'
import { LessonQuizActivity } from '@/features/learning/components/lesson-quiz-activity'
import { lessonFailure } from '@/features/learning/components/lesson-failure'
import { getCourseQuiz } from '@/features/learning/services/course-quiz-reads'
import { getTreasures } from '@/features/ocean/services/treasure-reads'
import { ScreenShell } from '@/features/shared/components/screen-shell'

// A finished course's quiz, one question per screen. The URL holds the draw and the question, so a reload keeps the place.
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ courseId: string }>
  searchParams: Promise<{ draw?: string | string[]; q?: string | string[] }>
}) {
  const { courseId } = await params
  const { draw, q } = await searchParams
  const t = await getTranslations('courseQuiz')
  return memberPage(async ({ client, memberId }) => {
    const map = `/courses/${courseId}`
    const drawn = z.uuid().safeParse(draw)
    if (!drawn.success) redirect(`${map}/quiz?draw=${crypto.randomUUID()}`)
    const found = await getCourseQuiz(client, memberId, courseId, drawn.data)
    if (!found.success) {
      if (found.error === 'not_found') redirect(map)
      return lessonFailure(found.error)
    }
    const { questions } = found.data
    const asked = typeof q === 'string' && /^[1-9]\d*$/.test(q) ? Number(q) : 1
    const question = questions[asked - 1]
    const exit = { exitHref: map, exitLabel: t('toMap') }
    if (!question) {
      // A failed read only leaves the chest out.
      const treasures = await getTreasures(client)
      const chest = treasures.success
        ? treasures.data.find((d) => d.course_id === courseId.toLowerCase() && !d.item)
        : undefined
      return (
        <ScreenShell {...exit}>
          <CourseQuizDone
            mapHref={map}
            againHref={`${map}/quiz`}
            chestHref={chest ? `/ocean/treasures/${chest.id}` : null}
          />
        </ScreenShell>
      )
    }
    return (
      <ScreenShell {...exit}>
        <LessonQuizActivity
          key={question.id}
          mode="practice"
          questionId={question.id}
          prompt={question.prompt}
          choices={question.choices}
          questionIndex={asked}
          questionCount={questions.length}
          activityId={question.activityId}
          replayHref={`/lessons/${question.lessonId}/${question.replayPosition}`}
          nextHref={`${map}/quiz?draw=${drawn.data}&q=${asked + 1}`}
        />
      </ScreenShell>
    )
  })
}
