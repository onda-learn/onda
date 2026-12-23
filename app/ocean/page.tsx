import { memberPage } from '@/features/access/components/member-page'
import { Unavailable } from '@/features/access/components/unavailable'
import { MayEntry } from '@/features/companion/components/may-entry'
import { MyOceanView } from '@/features/ocean/components/my-ocean-view'
import { getOcean } from '@/features/ocean/services/ocean-reads'
import { ScreenShell } from '@/features/shared/components/screen-shell'

// The member's own reef. Derived from their own records; nobody else reads it (E06-REQ-03.5).
// `new` names the lesson whose coral grows in. It only picks among the member's own corals, so any other value does nothing.
export default async function Page({ searchParams }: { searchParams: Promise<{ new?: string | string[] }> }) {
  const { new: grown } = await searchParams
  return memberPage(async ({ client, memberId, profile }) => {
    const ocean = await getOcean(client, memberId)
    if (!ocean.success) return <Unavailable />
    return (
      <ScreenShell nav={{ current: 'home' }} width="wide">
        <MayEntry from="ocean" />
        <MyOceanView
          view={ocean.data}
          homeHref="/"
          avatar={profile.avatar}
          displayName={profile.display_name ?? ''}
          growLessonId={typeof grown === 'string' ? grown : undefined}
        />
      </ScreenShell>
    )
  })
}
