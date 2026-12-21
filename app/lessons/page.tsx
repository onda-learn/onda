import { Unavailable, memberPage } from '@/features/access/components/member-page'
import { HomeView } from '@/features/learning/components/home-view'
import { getHome } from '@/features/learning/services/home-reads'
import { getOcean } from '@/features/ocean/services/ocean-reads'
import { ScreenShell } from '@/features/shared/components/screen-shell'

// The home page (E06-REQ-06). Shows no overdue work or reminder (INV-1). A member opens any listed lesson directly (INV-2).
// A failed reef read leaves the reef out; the action and the list still stand (E06-REQ-06.6).
export default async function Page() {
  return memberPage(async ({ client, memberId, profile }) => {
    const [home, ocean] = await Promise.all([getHome(client, memberId), getOcean(client, memberId)])
    if (!home.success) return <Unavailable />
    return (
      <ScreenShell>
        <HomeView
          ocean={ocean.success ? ocean.data : null}
          avatar={profile.avatar}
          displayName={profile.display_name ?? ''}
          target={home.data.target}
          courses={home.data.courses}
          otherLessons={home.data.otherLessons}
          links={{ ocean: '/ocean', review: '/review', profile: '/profile' }}
        />
      </ScreenShell>
    )
  })
}
