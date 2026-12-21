import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { memberPage } from '@/features/access/components/member-page'
import { lessonFailure } from '@/features/learning/components/lesson-failure'
import { LessonSummary } from '@/features/learning/components/lesson-summary'
import { resumeTarget } from '@/features/learning/resume'
import { getLessonView } from '@/features/learning/services/lesson-reads'
import { getSummaryRewards } from '@/features/ocean/services/ocean-reads'
import { ScreenShell } from '@/features/shared/components/screen-shell'

// The summary exists only when every activity is complete in the database (E01-REQ-15.1, 15.2).
// A preview stores nothing, so an admin may open it directly and earns nothing.
// A learner sent back to an unfinished activity is told so there (`left`).
export default async function Page({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await params
  const t = await getTranslations('summary')
  return memberPage(async ({ client, memberId }) => {
    const found = await getLessonView(client, memberId, lessonId)
    if (!found.success) return lessonFailure(found.error)
    const { activities, completed, preview, title } = found.data
    const target = resumeTarget(activities.map((a) => a.id), completed)
    if (!preview && target.kind === 'activity') redirect(`/lessons/${lessonId}/${target.position}?left=1`)
    // A failed reward read leaves the lines out. The summary itself still stands.
    const rewards = preview ? null : await getSummaryRewards(client, memberId, lessonId)
    return (
      <ScreenShell exitHref="/lessons">
        <LessonSummary
          summary={{ headline: t('headline', { title }), body: t('body') }}
          lessonsHref="/lessons"
          reviewHref="/review"
          // A completion that earned a coral lets My Ocean grow it in (E06-REQ-07.2).
          oceanHref={rewards?.success && rewards.data.lesson > 0 ? `/ocean?new=${lessonId}` : '/ocean'}
          rewards={rewards?.success ? rewards.data : null}
          saved={!preview}
        />
      </ScreenShell>
    )
  })
}
