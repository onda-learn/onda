import { useTranslations } from 'next-intl'
import { CourseRow } from '@/features/learning/components/course-row'
import { HomeGreeting } from '@/features/learning/components/home-greeting'
import { ReviewInvite } from '@/features/learning/components/review-invite'
import { KeepLearningCard } from '@/features/learning/components/keep-learning-card'
import type { Course } from '@/features/learning/components/lesson-list'
import type { KeepLearningTarget } from '@/features/learning/services/choose-keep-learning'
import { ChestOffer, type WaitingChest } from '@/features/ocean/components/chest-offer'
import { HomeReef } from '@/features/ocean/components/home-reef'
import type { OceanView } from '@/features/ocean/services/build-ocean-view'
import type { TreasureId } from '@/features/ocean/services/treasures'
import { greetingKey } from '@/features/ocean/services/greeting-key'
import { QuietAction, SecondaryAction } from '@/features/shared/components/actions'

// `review` is set only while items wait: it is the offer of today's review.
export type HomeLinks = { ocean: string; lessons: string; profile: string; review?: string; reviewList: string }

// The learner's first screen answers one question, "what do I learn today?" (E06-REQ-08): a greeting from Mây,
// the reef and one keep-learning card, then the courses. The full lesson list lives on its own tab (E06-REQ-09.2).
// `ocean` is null when the reef could not be read: the greeting, the card and the courses stand, and My Ocean
// stays a link away (E06-REQ-10.3). No overdue work, no countdown, no reminder (INV-1).
// From 761 px the reef is the left column and the rest stands beside it, all in view (E08-REQ-25).
export function HomeView({
  ocean,
  avatar,
  displayName,
  target,
  courses,
  featured,
  hasLessons,
  links,
  may,
  share,
  treasures,
  chest,
}: {
  ocean: OceanView | null
  avatar: string | null
  displayName: string
  target: KeepLearningTarget | null
  courses: Course[]
  featured?: Course[]
  hasLessons: boolean
  links: HomeLinks
  // Mây's control in the greeting. Absent when no model is configured.
  may?: React.ReactNode
  // "Share what you know". Absent when no model is configured.
  share?: React.ReactNode
  treasures?: TreasureId[]
  // The unopened chest, or how many wait. Absent when none does or the read failed.
  chest?: WaitingChest
}) {
  const oceanText = useTranslations('ocean')
  const reviewText = useTranslations('review')
  return (
    <div className="wide:grid wide:grid-cols-[58fr_42fr] wide:items-start wide:gap-x-10">
      <HomeGreeting
        avatar={avatar}
        displayName={displayName}
        line={ocean ? greetingKey(ocean) : 'greetingPlain'}
        may={may}
        profileHref={links.profile}
      />
      {ocean ? (
        <HomeReef view={ocean} oceanHref={links.ocean} treasures={treasures} />
      ) : (
        <div className="mb-2 wide:col-start-2">
          <QuietAction href={links.ocean}>{oceanText('link')}</QuietAction>
        </div>
      )}
      {chest && (
        <div className="mb-6 wide:col-start-2">
          <ChestOffer chest={chest} />
        </div>
      )}
      <KeepLearningCard target={target} hasLessons={hasLessons} lessonsHref={links.lessons} />
      {links.review && <ReviewInvite href={links.review} />}
      <div className="mb-6 wide:col-start-2">
        <SecondaryAction href={links.reviewList}>{reviewText('tag')}</SecondaryAction>
      </div>
      {share && <div className="mb-2 wide:col-start-2">{share}</div>}
      <CourseRow courses={courses} heading="courses" />
      {featured && <CourseRow courses={featured} heading="featured" />}
    </div>
  )
}
