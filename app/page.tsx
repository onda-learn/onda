import { memberPage } from '@/features/access/components/member-page'
import { Unavailable } from '@/features/access/components/unavailable'
import { HomeMay } from '@/features/companion/components/home-may'
import { mayForHome } from '@/features/companion/services/may-for-home'
import { createDraftAction } from '@/features/lessons/actions/lesson-mutation-actions'
import { ShareLesson } from '@/features/lessons/components/share-lesson'
import { isModelConfigured } from '@/server/agents/gateway'
import { HomeView } from '@/features/learning/components/home-view'
import { getHome } from '@/features/learning/services/home-reads'
import { getOcean } from '@/features/ocean/services/ocean-reads'
import { getTreasures } from '@/features/ocean/services/treasure-reads'
import { reefFloor } from '@/features/ocean/services/treasures'
import { waitingChest } from '@/features/ocean/services/waiting-chest'
import { reviewSession } from '@/server/privileged/review-records-server'
import { ScreenShell } from '@/features/shared/components/screen-shell'

// The home page (E06-REQ-08). Shows no overdue work or reminder (INV-1). A signed-out visitor goes to sign-in.
// A failed reef read leaves the reef out; the greeting, the card and the courses still stand (E06-REQ-10.3).
// A failed treasure read leaves out only the treasures.
export default async function HomePage() {
  return memberPage(async ({ client, memberId, profile }) => {
    const [home, ocean, may, daily, found] = await Promise.all([
      getHome(client, memberId),
      getOcean(client, memberId),
      mayForHome(client, memberId),
      reviewSession(client, memberId),
      getTreasures(client),
    ])
    if (!home.success) return <Unavailable />
    return (
      <ScreenShell nav={{ current: 'home' }} width="wide">
        <HomeView
          ocean={ocean.success ? ocean.data : null}
          avatar={profile.avatar}
          displayName={profile.display_name ?? ''}
          treasures={found.success ? reefFloor(found.data) : undefined}
          chest={found.success ? waitingChest(found.data) : undefined}
          target={home.data.target}
          courses={home.data.courses}
          featured={home.data.featured}
          hasLessons={home.data.hasLessons}
          // A failed read of today's session leaves out the offer; the rest of the page stands.
          links={{
            ocean: '/ocean',
            lessons: '/lessons',
            profile: '/profile',
            reviewList: '/review',
            review: daily.success && daily.data.length > 0 ? '/review/daily' : undefined,
          }}
          share={isModelConfigured(undefined, 'tool-heavy') ? <ShareLesson create={createDraftAction} /> : undefined}
          may={
            may ? (
              <HomeMay conversation={may} meet={may.messages.length === 0 && !may.activeRunId && !may.failed} />
            ) : undefined
          }
        />
      </ScreenShell>
    )
  })
}
