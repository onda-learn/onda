import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { LessonMay } from '@/features/companion/components/lesson-may'
import { MayProvider } from '@/features/companion/components/may-provider'
import { mayForLesson } from '@/features/companion/services/may-for-lesson'
import { getTreasures } from '@/features/ocean/services/treasure-reads'
import { memberPage } from '@/features/access/components/member-page'
import { lessonFailure } from '@/features/learning/components/lesson-failure'
import { LessonSummary } from '@/features/learning/components/lesson-summary'
import { resumeTarget } from '@/features/learning/resume'
import { getLessonCourseId } from '@/features/learning/services/course-reads'
import { openLesson } from '@/features/learning/services/open-lesson'
import { getSummaryRewards } from '@/features/ocean/services/ocean-reads'
import { ScreenShell } from '@/features/shared/components/screen-shell'

// The summary exists only when every activity is complete in the database (E01-REQ-15.1, 15.2).
// A preview stores nothing, so an admin may open it directly and earns nothing.
// A learner sent back to an unfinished activity is told so there (`left`).
export default async function Page({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await params
  const t = await getTranslations('summary')
  const td = await getTranslations('draft')
  return memberPage(async ({ client, memberId }) => {
    const found = await openLesson(client, memberId, lessonId)
    if (!found.success) return lessonFailure(found.error)
    const { activities, completed, preview, title } = found.data
    const target = resumeTarget(
      activities.map((a) => a.id),
      completed,
    )
    if (!preview && target.kind === 'activity') redirect(`/lessons/${lessonId}/${target.position}?left=1`)
    // A failed reward read leaves the lines out. The summary itself still stands.
    const rewards = preview ? null : await getSummaryRewards(client, memberId, lessonId)
    const [courseId, collection] = preview
      ? [null, null]
      : await Promise.all([getLessonCourseId(client, lessonId), getTreasures(client, lessonId)])
    // A first completion names its lesson, so the map moves the marker once (E05-REQ-08.1) and My Ocean grows its coral (E06-REQ-07.2).
    const may = await mayForLesson(client, memberId, found.data)
    const earned = rewards?.success === true && rewards.data.lesson > 0
    const screen = (
      <ScreenShell
        {...(preview
          ? { exitHref: `/lessons/${lessonId}/draft`, exitLabel: td('backToDraft') }
          : { exitHref: '/lessons' })}
      >
        <LessonSummary
          summary={{ headline: t('headline', { title }) }}
          homeHref="/"
          offers={
            collection?.success
              ? collection.data.flatMap((row) =>
                  !row.item && row.title ? [{ id: row.id, title: row.title, href: '/ocean/treasures/' + row.id }] : [],
                )
              : []
          }
          reviewHref="/review"
          mapHref={courseId ? `/courses/${courseId}${earned ? `?from=${lessonId}` : ''}` : null}
          oceanHref={earned ? `/ocean?new=${lessonId}` : '/ocean'}
          rewards={rewards?.success ? rewards.data : null}
          companion={may && <LessonMay step="summary" />}
        />
      </ScreenShell>
    )
    return may ? <MayProvider {...may}>{screen}</MayProvider> : screen
  })
}
