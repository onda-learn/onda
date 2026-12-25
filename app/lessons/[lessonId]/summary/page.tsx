import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { LessonMay } from '@/features/companion/components/lesson-may'
import { MayProvider } from '@/features/companion/components/may-provider'
import { mayForLesson } from '@/features/companion/services/may-for-lesson'
import { memberPage } from '@/features/access/components/member-page'
import { lessonFailure } from '@/features/learning/components/lesson-failure'
import { LessonFinish } from '@/features/learning/components/lesson-finish'
import { resumeTarget } from '@/features/learning/resume'
import { finishStep } from '@/features/learning/services/finish-step'
import { listLessons } from '@/features/learning/services/lesson-reads'
import { openLesson } from '@/features/learning/services/open-lesson'
import { getCompletion } from '@/features/ocean/services/ocean-reads'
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
    // The stored id: the one in the address may differ in letter case.
    const { id, activities, completed, preview, title } = found.data
    const target = resumeTarget(
      activities.map((a) => a.id),
      completed,
    )
    if (!preview && target.kind === 'activity') redirect(`/lessons/${id}/${target.position}?left=1`)
    // A failed read leaves out what it would have told: the reward lines, or the next lesson and the course. The summary itself
    // still stands.
    const [completion, list, may] = await Promise.all([
      preview ? null : getCompletion(client, memberId, id),
      preview ? null : listLessons(client, memberId),
      mayForLesson(client, memberId, found.data),
    ])
    const earned = completion?.success ? completion.data : null
    const { finishedCourse, ...step } = finishStep(list?.success ? list.data : null, id, earned)
    const screen = (
      <ScreenShell
        {...(preview ? { exitHref: `/lessons/${id}/draft`, exitLabel: td('backToDraft') } : { exitHref: '/lessons' })}
      >
        <LessonFinish
          {...step}
          headline={finishedCourse ? t('courseHeadline', { title: finishedCourse }) : t('headline', { title })}
          rewards={earned?.rewards ?? null}
          homeHref="/"
          // A first completion names its lesson, so My Ocean grows its piece once (E06-REQ-07.2).
          oceanHref={earned?.rewards.lesson ? `/ocean?new=${id}` : '/ocean'}
          companion={may && <LessonMay step="summary" />}
        />
      </ScreenShell>
    )
    return may ? <MayProvider {...may}>{screen}</MayProvider> : screen
  })
}
