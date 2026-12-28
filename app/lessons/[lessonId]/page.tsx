import { redirect } from 'next/navigation'
import { memberPage } from '@/features/access/components/member-page'
import { lessonFailure } from '@/features/learning/components/lesson-failure'
import { resumeTarget } from '@/features/learning/resume'
import { openLesson } from '@/features/learning/services/open-lesson'

// Opens the lesson at the saved position: the activity after the furthest completed one, or the first (E01-REQ-13.1).
// A finished lesson opens at the first, to learn it again.
export default async function Page({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await params
  return memberPage(async ({ client, memberId }) => {
    const view = await openLesson(client, memberId, lessonId)
    if (!view.success) return lessonFailure(view.error)
    const target = resumeTarget(
      view.data.activities.map((a) => a.id),
      view.data.completed,
    )
    redirect(`/lessons/${lessonId}/${target.kind === 'activity' ? target.position : 1}`)
  })
}
