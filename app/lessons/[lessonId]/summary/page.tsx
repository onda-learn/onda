import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { LessonMay } from '@/features/companion/components/lesson-may'
import { MayProvider } from '@/features/companion/components/may-provider'
import { mayForLesson } from '@/features/companion/services/may-for-lesson'
import { memberPage } from '@/features/access/components/member-page'
import { lessonFailure } from '@/features/learning/components/lesson-failure'
import { LessonFinish } from '@/features/learning/components/lesson-finish'
import { leftOf } from '@/features/learning/resume'
import { finishStep } from '@/features/learning/services/finish-step'
import { lessonContext } from '@/features/learning/services/learner-courses'
import { courseHolding } from '@/features/learning/services/choose-keep-learning'
import { openLesson } from '@/features/learning/services/open-lesson'
import { getCompletion } from '@/features/ocean/services/ocean-reads'
import { getTreasures } from '@/features/ocean/services/treasure-reads'
import { ScreenShell } from '@/features/shared/components/screen-shell'

// The summary exists only when every required activity is complete in the database (E01-REQ-15.1, 15.2).
// A preview stores nothing, so an admin may open it directly and earns nothing.
// A learner sent back to an unfinished activity is told so there (`left`).
export default async function Page({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await params
  const t = await getTranslations('summary')
  const td = await getTranslations('draft')
  const tr = await getTranslations('lessonReview')
  const ts = await getTranslations('shell')
  return memberPage(async ({ client, memberId }) => {
    const found = await openLesson(client, memberId, lessonId)
    if (!found.success) return lessonFailure(found.error)
    // The stored id: the one in the address may differ in letter case.
    const { id, activities, completed, preview, isAuthor, title } = found.data
    // An admin previews a member's update from its review, and cannot start a run of Mây on it.
    const theirs = preview && !isAuthor
    const left = leftOf(activities, completed)
    if (!preview && left !== null) redirect(`/lessons/${id}/${left}?left=1`)
    // A failed read only leaves its own part out: the summary still stands.
    const [completion, context, treasures, may] = await Promise.all([
      preview ? null : getCompletion(client, memberId, id),
      preview ? null : lessonContext(client, memberId, id),
      preview ? null : getTreasures(client, id),
      theirs ? null : mayForLesson(client, memberId, found.data),
    ])
    const earned = completion?.success ? completion.data : null
    // A course the learner can no longer read has no title. My Ocean still holds its chest.
    const chests = (treasures?.success ? treasures.data : []).flatMap((row) =>
      !row.item && row.title && row.course_id
        ? [{ id: row.id, courseId: row.course_id, title: row.title, href: `/ocean/treasures/${row.id}` }]
        : [],
    )
    const { finishedCourse, ...step } = finishStep(context?.success ? context.data : null, id, earned, chests)
    // The same course as the tile below it.
    const courseHref = context?.success ? courseHolding(context.data.courses, id)?.href : undefined
    const screen = (
      <ScreenShell
        {...(!preview
          ? courseHref
            ? { exitHref: courseHref, exitLabel: ts('course') }
            : { exitHref: '/lessons' }
          : theirs
            ? { exitHref: `/lessons/${id}/review`, exitLabel: tr('open') }
            : { exitHref: `/lessons/${id}/draft`, exitLabel: td('backToDraft') })}
      >
        <LessonFinish
          {...step}
          headline={finishedCourse ? t('courseHeadline', { title: finishedCourse }) : t('headline', { title })}
          rewards={earned?.rewards ?? null}
          chests={chests}
          homeHref="/"
          againHref={`/lessons/${id}/1`}
          // `new` makes My Ocean grow the piece once (E06-REQ-07.2).
          oceanHref={earned?.rewards.lesson ? `/ocean?new=${id}` : '/ocean'}
          companion={may && <LessonMay step="summary" />}
        />
      </ScreenShell>
    )
    return may ? <MayProvider {...may}>{screen}</MayProvider> : screen
  })
}
