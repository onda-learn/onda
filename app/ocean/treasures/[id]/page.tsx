import { redirect } from 'next/navigation'
import { getFormatter, getTranslations } from 'next-intl/server'
import { memberPage } from '@/features/access/components/member-page'
import { getCourseMap } from '@/features/learning/services/course-reads'
import { openTreasureAction } from '@/features/ocean/actions/treasure-mutation-actions'
import { Collection } from '@/features/ocean/components/collection'
import { Reef } from '@/features/ocean/components/reef'
import { Treasure } from '@/features/ocean/components/treasure'
import { islandsFor } from '@/features/ocean/services/islands'
import { getTreasures } from '@/features/ocean/services/treasure-reads'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { organizationTimeZone } from '@/server/settings/time-zone'

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const t = await getTranslations()
  const format = await getFormatter()
  return memberPage(async ({ client, memberId }) => {
    const found = await getTreasures(client)
    if (!found.success)
      return (
        <ScreenShell exitHref="/ocean">
          <Collection items={null} retryHref="/ocean" />
        </ScreenShell>
      )
    const entry = found.data.find((row) => row.id === id)
    if (!entry) redirect('/ocean')
    const view = entry.course_id ? await getCourseMap(client, memberId, entry.course_id) : null
    const course = view?.success ? view.data : null
    const mapHref = course ? `/courses/${course.course.id}` : null
    const stops =
      course?.map.lectures.flatMap((l) => l.stops.filter((s) => s.state === 'done').map((s) => s.lessonId)) ?? []
    return (
      <ScreenShell exitHref={mapHref ?? '/ocean'} exitLabel={mapHref ? t('courseMap.mapLabel') : t('ocean.title')}>
        <Treasure
          key={id}
          initial={entry.item ? 'saved' : 'opening'}
          item={entry.item}
          earned={format.dateTime(new Date(entry.created_at), {
            dateStyle: 'medium',
            timeZone: organizationTimeZone(),
          })}
          title={course?.course.title ?? null}
          count={course?.map.complete ? course.map.total : null}
          collectionHref="/ocean#treasures"
          quizHref={course?.map.complete && course.course.hasFinalQuiz ? `${mapHref}/quiz` : null}
          openAction={openTreasureAction.bind(null, id)}
        >
          <Reef island={islandsFor(stops).at(-1)!} visitorKey={id} size="thumb" />
        </Treasure>
      </ScreenShell>
    )
  })
}
