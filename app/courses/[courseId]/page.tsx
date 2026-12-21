import { memberPage } from '@/features/access/components/member-page'
import { lessonFailure } from '@/features/learning/components/lesson-failure'
import { CourseMapView, CourseNotFound } from '@/features/learning/components/course-map'
import { getCourseMap } from '@/features/learning/services/course-reads'
import { ScreenShell } from '@/features/shared/components/screen-shell'

// Shows where the member stands in a published course. Any stop opens (INV-2); progress comes from the lessons.
export default async function Page({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params
  return memberPage(async ({ client, memberId }) => {
    const view = await getCourseMap(client, memberId, courseId)
    if (!view.success && view.error === 'not_found') {
      return (
        <ScreenShell exitHref="/lessons">
          <CourseNotFound />
        </ScreenShell>
      )
    }
    if (!view.success) return lessonFailure(view.error)
    const { course, map } = view.data
    return (
      <ScreenShell exitHref="/lessons">
        <CourseMapView title={course.title} description={course.description} theme={course.theme} map={map} />
      </ScreenShell>
    )
  })
}
