import { redirect } from 'next/navigation'
import { memberPage } from '@/features/access/components/member-page'
import { lessonFailure } from '@/features/learning/components/lesson-failure'
import { resumeTarget } from '@/features/learning/resume'
import { getLessonView } from '@/features/learning/services/lesson-reads'

// Opens the lesson at the saved position: the activity after the furthest completed one, or the first (E01-REQ-13.1).
export default async function Page({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await params
  return memberPage(async ({ client, memberId }) => {
    const view = await getLessonView(client, memberId, lessonId)
    if (!view.success) return lessonFailure(view.error)
    const target = resumeTarget(
      view.data.activities.map((a) => a.id),
      view.data.completed,
    )
    redirect(target.kind === 'summary' ? `/lessons/${lessonId}/summary` : `/lessons/${lessonId}/${target.position}`)
  })
}
