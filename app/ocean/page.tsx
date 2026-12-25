import { getTreasures } from '@/features/ocean/services/treasure-reads'
import { memberPage } from '@/features/access/components/member-page'
import { getTranslations } from 'next-intl/server'
import { StateNotice } from '@/features/shared/components/state-notice'
import { Collection } from '@/features/ocean/components/collection'

import { MayEntry } from '@/features/companion/components/may-entry'
import { MyOceanView } from '@/features/ocean/components/my-ocean-view'
import { getOcean } from '@/features/ocean/services/ocean-reads'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { reefFloor } from '@/features/ocean/services/treasures'

// The member's own reef. Derived from their own records; nobody else reads it (E06-REQ-03.5).
// `new` names the lesson whose coral grows in. It only picks among the member's own corals, so any other value does nothing.
export default async function Page({ searchParams }: { searchParams: Promise<{ new?: string | string[] }> }) {
  const { new: grown } = await searchParams
  return memberPage(async ({ client, memberId, profile }) => {
    const [ocean, found] = await Promise.all([getOcean(client, memberId), getTreasures(client)])
    const collection = (
      <Collection
        items={found.success ? found.data.map((row) => ({ ...row, href: '/ocean/treasures/' + row.id })) : null}
        retryHref="/ocean"
      />
    )
    if (!ocean.success) {
      const t = await getTranslations('unavailable')
      return (
        <ScreenShell nav={{ current: 'home' }}>
          <StateNotice tone="warning" alert title={t('title')}>
            {t('body')}
          </StateNotice>
          {collection}
        </ScreenShell>
      )
    }
    return (
      <ScreenShell nav={{ current: 'home' }} width="wide">
        <MayEntry from="ocean" />
        <MyOceanView
          view={ocean.data}
          collection={collection}
          treasures={found.success ? reefFloor(found.data) : undefined}
          homeHref="/"
          avatar={profile.avatar}
          displayName={profile.display_name ?? ''}
          growLessonId={typeof grown === 'string' ? grown : undefined}
        />
      </ScreenShell>
    )
  })
}
