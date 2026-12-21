import { Unavailable, memberPage } from '@/features/access/components/member-page'
import { MyOceanView } from '@/features/ocean/components/my-ocean-view'
import { getOcean } from '@/features/ocean/services/ocean-reads'
import { ScreenShell } from '@/features/shared/components/screen-shell'

// The member's own reef. Derived from their own records; nobody else reads it (E06-REQ-03.5).
export default async function Page() {
  return memberPage(async ({ client, memberId, profile }) => {
    const ocean = await getOcean(client, memberId)
    if (!ocean.success) return <Unavailable />
    return (
      <ScreenShell exitHref="/lessons">
        <MyOceanView view={ocean.data} lessonsHref="/lessons" avatar={profile.avatar} displayName={profile.display_name ?? ''} />
      </ScreenShell>
    )
  })
}
