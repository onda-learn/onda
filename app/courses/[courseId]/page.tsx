import { getTreasures } from '@/features/ocean/services/treasure-reads'
import { memberPage } from '@/features/access/components/member-page'
import { lessonFailure } from '@/features/learning/components/lesson-failure'
import { CourseMapView, CourseNotFound } from '@/features/learning/components/course-map'
import { travelOrigin } from '@/features/learning/services/build-course-map'
import { getCourseMap } from '@/features/learning/services/course-reads'
import { getOcean } from '@/features/ocean/services/ocean-reads'
import { ScreenShell } from '@/features/shared/components/screen-shell'

// Shows where the member stands in a published course. Any stop opens (INV-2); progress comes from the lessons.
// The header counters are the home page's: a failed reef read leaves them out and the map still stands.
// `from` names the lesson the member just finished, so the marker travels from it once. Only a done stop before the current one counts.
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ courseId: string }>
  searchParams: Promise<{ from?: string | string[] }>
}) {
  const { courseId } = await params
  const { from } = await searchParams
  return memberPage(async ({ client, memberId }) => {
    const [view, ocean] = await Promise.all([getCourseMap(client, memberId, courseId), getOcean(client, memberId)])
    if (!view.success && view.error === 'not_found') {
      return (
        <ScreenShell exitHref="/lessons">
          <CourseNotFound />
        </ScreenShell>
      )
    }
    if (!view.success) return lessonFailure(view.error)
    const { course, map } = view.data
    const collection = map.complete ? await getTreasures(client) : null
    const chest = collection?.success
      ? collection.data.find((d) => d.course_id === courseId.toLowerCase() && !d.item)
      : null
    const travelFrom = travelOrigin(map, typeof from === 'string' ? from : undefined)
    return (
      <CourseMapView
        title={course.title}
        theme={course.theme}
        map={map}
        counters={ocean.success ? ocean.data : null}
        travelFrom={travelFrom}
        treasureHref={chest ? '/ocean/treasures/' + chest.id : null}
        quizHref={course.hasFinalQuiz ? `/courses/${courseId}/quiz` : null}
      />
    )
  })
}
