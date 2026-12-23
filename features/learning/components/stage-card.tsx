import type { ElementType } from 'react'
import { useTranslations } from 'next-intl'
import { LESSON_STARS } from '@/features/ocean/services/derive-ocean'
import { stageTarget, type MapLecture, type Stop } from '@/features/learning/services/build-course-map'
import { Card } from '@/features/shared/components/ui/card'
import { StarCount } from '@/features/shared/components/star-count'

const BADGE = {
  done: 'bg-(--accent) text-[#101537]',
  current: 'bg-primary text-white',
  upcoming: 'bg-tile text-tile-ink',
}

// A stage on the map: its stops in order, each one a link to its lesson (INV-2), and one action. It sits on a light card in the theme's sky.
// A done stop shows a check, any other its number: no lock. The state is also text for assistive technology.
export function StageCard({
  lecture,
  place,
  total,
  current,
  titleId,
  Title = 'h2',
}: {
  lecture: MapLecture
  place: number
  total: number
  current: Stop | null
  titleId?: string
  Title?: ElementType
}) {
  const t = useTranslations('courseMap')
  const reward = useTranslations('summary')
  const { stop, continues } = stageTarget(lecture, current)
  const state = { done: t('stopDone'), current: t('stopCurrent'), upcoming: t('stopUpcoming') }
  return (
    <Card className="p-5 shadow-[0_6px_var(--color-lip)]">
      <p className="text-sm font-bold text-primary">
        <span aria-hidden>
          {place}/{total}
        </span>
        <span className="sr-only">{t('stage', { n: place, total })}</span>
      </p>
      <Title id={titleId} className="mb-3 mt-1 text-xl font-bold leading-tight">
        {lecture.title}
      </Title>
      <ul>
        {lecture.stops.map((s) => (
          <li key={s.lessonId}>
            <a href={s.href} className="flex min-h-12 items-center gap-3 border-t border-line py-1 text-base">
              <span
                aria-hidden
                className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold ${BADGE[s.state]}`}
              >
                {s.state === 'done' ? (
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={3.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="size-4"
                  >
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                ) : (
                  s.number
                )}
              </span>
              <span className="flex-1">
                <span className="sr-only">{state[s.state]}: </span>
                {s.title}
              </span>
              {s.state === 'current' && (
                <StarCount label={reward('rewardStars', { count: LESSON_STARS })}>{`+${LESSON_STARS}`}</StarCount>
              )}
            </a>
          </li>
        ))}
      </ul>
      <a
        href={stop.href}
        className="mt-4 flex min-h-[54px] w-full items-center justify-center gap-2 rounded-md bg-(--accent) px-4 text-base font-bold text-[#101537] shadow-[0_5px_var(--edge)] motion-safe:active:translate-y-0.5"
      >
        <span>{continues ? t('continue', { n: stop.number }) : t('open', { n: stop.number })}</span>
        <span aria-hidden>→</span>
      </a>
    </Card>
  )
}
