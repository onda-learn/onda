import { useTranslations } from 'next-intl'
import { HomeReef } from '@/features/ocean/components/home-reef'
import type { OceanView } from '@/features/ocean/services/build-ocean-view'
import { LessonList, type Course, type LessonListItem } from '@/features/learning/components/lesson-list'
import type { KeepLearningTarget } from '@/features/learning/services/choose-keep-learning'
import { PrimaryAction, QuietAction } from '@/features/shared/components/actions'
import { Avatar } from '@/features/shared/components/avatar'
import { StateNotice } from '@/features/shared/components/state-notice'

export type HomeLinks = { ocean: string; review: string; profile: string }

// The learner's first screen: the compact reef, one keep-learning action, then the lessons (E06-REQ-06.1).
// `ocean` is null when the reef could not be read: the action and the list stand, and My Ocean stays a link away (E06-REQ-06.6).
// No overdue work, no countdown, no reminder (INV-1). Every lesson stays one tap away (INV-2).
export function HomeView({
  ocean,
  avatar,
  displayName,
  target,
  courses,
  otherLessons,
  links,
}: {
  ocean: OceanView | null
  avatar: string | null
  displayName: string
  target: KeepLearningTarget | null
  courses: Course[]
  otherLessons: LessonListItem[]
  links: HomeLinks
}) {
  const t = useTranslations('home')
  const oceanText = useTranslations('ocean')
  const profile = useTranslations('profile')
  const review = useTranslations('review')
  const hasLessons = courses.length + otherLessons.length > 0
  return (
    <>
      {ocean && <HomeReef view={ocean} oceanHref={links.ocean} avatar={avatar} displayName={displayName} />}
      {target ? (
        <section className="mb-6">
          <p className="mb-2 text-support text-muted">
            {t('upNext')} <strong id="keep-learning-target" className="font-extrabold text-ink">{target.title}</strong>
          </p>
          <PrimaryAction href={target.href} describedBy="keep-learning-target">
            {t('keepLearning')}
          </PrimaryAction>
        </section>
      ) : (
        hasLessons && (
          <div className="mb-6">
            <StateNotice tone="success">{t('allDone')}</StateNotice>
          </div>
        )
      )}
      <LessonList courses={courses} otherLessons={otherLessons} />
      <div className="mt-6 flex flex-wrap gap-2">
        {!ocean && <QuietAction href={links.ocean}>{oceanText('link')}</QuietAction>}
        <QuietAction href={links.review}>{review('tag')}</QuietAction>
        <QuietAction href={links.profile}>
          <span className="mr-2">
            <Avatar avatar={avatar} displayName={displayName} size={32} />
          </span>
          {profile('title')}
        </QuietAction>
      </div>
    </>
  )
}
