import { useTranslations } from 'next-intl'
import type { KeepLearningTarget } from '@/features/learning/services/choose-keep-learning'
import type { Rewards } from '@/features/ocean/services/derive-ocean'
import { ChestLink } from '@/features/ocean/components/chest-link'
import { ChestOffer } from '@/features/ocean/components/chest-offer'
import { Footer, PrimaryAction, QuietAction } from '@/features/shared/components/actions'
import { Mascot } from '@/features/shared/components/mascot'
import { ScreenHeading } from '@/features/shared/components/screen-heading'
import { StarCount } from '@/features/shared/components/star-count'
import { Button } from '@/features/shared/components/ui/button'
import { Progress } from '@/features/shared/components/ui/progress'

// What the learner can do next. `lesson` follows the home page's rule. `place` says where it stands: after the finished lesson in
// the course, before it because the learner skipped ahead, or outside the course.
// `chest`: this lesson finished a course without a quiz, and its chest waits.
// `none`: every lesson is finished. `unknown`: a preview, or the read failed, so the screen claims nothing.
export type FinishNext =
  | { kind: 'lesson'; target: KeepLearningTarget; place: 'next' | 'earlier' | 'elsewhere' }
  | { kind: 'quiz'; href: string }
  | { kind: 'chest'; href: string }
  | { kind: 'none' }
  | { kind: 'unknown' }

// A course that holds the lesson and whose chest the learner has not opened.
export type FinishChest = { id: string; courseId: string; href: string; title: string }

export type FinishCourse = { title: string; done: number; total: number; mapHref: string }

// One line for each reward this completion earned. A repeat with no reward shows none (E06-REQ-04.1).
function OceanTile({ rewards, href }: { rewards: Rewards | null; href: string }) {
  const t = useTranslations('summary')
  const lines = [
    { id: 'daily', label: t('rewardDaily'), stars: rewards?.daily ?? 0 },
    { id: 'lesson', label: t('rewardLesson'), stars: rewards?.lesson ?? 0 },
    { id: 'bonus', label: t('rewardBonus', { days: rewards?.bonus?.days ?? 0 }), stars: rewards?.bonus?.stars ?? 0 },
  ].filter((l) => l.stars > 0)
  const Tile = lines.length > 0 ? 'section' : 'div'
  return (
    <Tile aria-labelledby={lines.length > 0 ? 'rewards-title' : undefined} className="rounded-lg bg-tile px-4 py-1.5">
      {lines.length > 0 && (
        <>
          <h2 id="rewards-title" className="sr-only">
            {t('rewardsTitle')}
          </h2>
          <ul className="flex flex-col gap-1 pt-1.5">
            {lines.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-3">
                <span className="font-semibold">{l.label}</span>
                <StarCount label={t('rewardStars', { count: l.stars })}>{`+${l.stars}`}</StarCount>
              </li>
            ))}
          </ul>
        </>
      )}
      <a href={href} className="flex min-h-11 items-center justify-between gap-3 text-sm font-bold text-primary">
        {rewards?.lesson ? t('newPiece') : t('ocean')}
        <span aria-hidden className="text-xl">
          ›
        </span>
      </a>
    </Tile>
  )
}

function CourseTile({ course }: { course: FinishCourse }) {
  const t = useTranslations('courseMap')
  const percent = course.total > 0 ? Math.min(100, Math.round((course.done / course.total) * 100)) : 0
  return (
    <a href={course.mapHref} className="block rounded-lg bg-tile px-4 py-2.5">
      <span className="sr-only">{`${t('mapLabel')}: `}</span>
      <span className="flex items-center justify-between gap-3 font-semibold">
        <span className="min-w-0 break-words">{course.title}</span>
        <span aria-hidden className="text-xl font-bold text-primary">
          ›
        </span>
      </span>
      <span className="block text-sm font-semibold text-muted">
        {t('progress', { done: course.done, total: course.total })}
      </span>
      <Progress
        aria-hidden
        value={percent}
        className="mt-1.5 h-[7px] bg-disabled-lip"
        indicatorClassName="bg-progress"
      />
    </a>
  )
}

function NextStep({ next }: { next: Extract<FinishNext, { kind: 'lesson' }> }) {
  const t = useTranslations('summary')
  const home = useTranslations('home')
  const { target, place } = next
  const label = { next: t('nextLabel'), earlier: t('remainingLabel'), elsewhere: t('suggestedLabel') }[place]
  const started = target.completed > 0
  return (
    <>
      <div className="mb-2">
        <p className="text-sm font-semibold text-muted">{label}</p>
        <h2 id="next-lesson-title" className="break-words text-lg font-extrabold leading-tight">
          {target.title}
        </h2>
        <p className="mt-0.5 text-sm font-semibold text-muted">
          {started
            ? home('progress', { done: target.completed, total: target.activityCount })
            : t('steps', { count: target.activityCount })}
        </p>
      </div>
      <PrimaryAction href={target.href} describedBy="next-lesson-title">
        {started ? home('keepLearning') : place === 'next' ? t('nextLesson') : t('startLesson')}
      </PrimaryAction>
    </>
  )
}

// The lesson summary, shown only after every activity is complete and saved. The next step is the one main action: the next
// lesson, the course quiz or the finished course's chest. Home stays a quiet step away. Nothing starts by itself.
export function LessonFinish({
  headline,
  next,
  course,
  rewards,
  chests = [],
  homeHref,
  againHref,
  oceanHref,
  companion,
}: {
  headline: string
  next: FinishNext
  course: FinishCourse | null
  rewards: Rewards | null
  chests?: FinishChest[]
  homeHref: string
  // The lesson's first step.
  againHref: string
  oceanHref: string
  // The invitation to Mây, when the installation has a model configured.
  companion?: React.ReactNode
}) {
  const t = useTranslations('summary')
  const home = useTranslations('home')
  const map = useTranslations('courseMap')
  const chest = useTranslations('courseTreasure')
  const leads = next.kind === 'lesson' || next.kind === 'quiz' || next.kind === 'chest'
  // The main action already leads to its chest.
  const offered = next.kind === 'chest' ? chests.filter((c) => c.href !== next.href) : chests
  return (
    <>
      <Mascot size={88} />
      <ScreenHeading title={headline} />
      {/* The margin keeps a focused control above the pinned actions. */}
      <div className="flex flex-col gap-2.5 [@media(min-height:600px)]:[&_:is(a,button)]:scroll-mb-72">
        {offered.map((c) => (
          <ChestOffer key={c.id} chest={c} />
        ))}
        <OceanTile rewards={rewards} href={oceanHref} />
        {course && <CourseTile course={course} />}
        {companion}
      </div>
      <Footer pinned="tall">
        {next.kind === 'lesson' && <NextStep next={next} />}
        {next.kind === 'quiz' && (
          <>
            <p className="mb-2 font-semibold">{t('quizInvite')}</p>
            <PrimaryAction href={next.href}>{map('quiz')}</PrimaryAction>
          </>
        )}
        {next.kind === 'chest' && (
          <Button asChild>
            <ChestLink href={next.href}>{chest('open')}</ChestLink>
          </Button>
        )}
        {next.kind === 'none' && <p className="mb-2 font-semibold">{home('allDone')}</p>}
        {!leads && <PrimaryAction href={homeHref}>{t('back')}</PrimaryAction>}
        <div className="mt-1.5 flex flex-wrap justify-center gap-x-3">
          <QuietAction href={againHref}>{t('again')}</QuietAction>
          {leads && <QuietAction href={homeHref}>{t('later')}</QuietAction>}
        </div>
      </Footer>
    </>
  )
}
