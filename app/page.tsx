import { Unavailable, memberPage } from '@/features/access/components/member-page'
import { HomeMay } from '@/features/companion/components/home-may'
import { mayForHome } from '@/features/companion/services/may-for-home'
import { HomeView } from '@/features/learning/components/home-view'
import { getHome } from '@/features/learning/services/home-reads'
import { getOcean } from '@/features/ocean/services/ocean-reads'
import { ScreenShell } from '@/features/shared/components/screen-shell'

// The home page (E06-REQ-08). Shows no overdue work or reminder (INV-1). A signed-out visitor goes to sign-in.
// A failed reef read leaves the reef out; the greeting, the card and the courses still stand (E06-REQ-10.3).
export default async function HomePage() {
  return memberPage(async ({ client, memberId, profile }) => {
    const [home, ocean, may] = await Promise.all([getHome(client, memberId), getOcean(client, memberId), mayForHome(client, memberId)])
    if (!home.success) return <Unavailable />
    return (
      <ScreenShell nav={{ current: 'home' }} width="wide">
        <HomeView
          ocean={ocean.success ? ocean.data : null}
          avatar={profile.avatar}
          displayName={profile.display_name ?? ''}
          target={home.data.target}
          courses={home.data.courses}
          hasLessons={home.data.courses.length + home.data.otherLessons.length > 0}
          links={{ ocean: '/ocean', lessons: '/lessons' }}
          may={may ? <HomeMay conversation={may} /> : undefined}
        />
      </ScreenShell>
    )
  })
}
