import { useTranslations } from 'next-intl'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { Reef } from '@/features/ocean/components/reef'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf } from '../screens'
import { course } from './_data/treasure'
import { treasureIds } from '@/features/ocean/services/treasures'
import { Treasure } from './mock-treasure'

export default async function Page({ searchParams }: StudioProps) {
  const selected = (await searchParams).item
  const state = pickState(statesOf('course-treasure'), (await searchParams).state)
  return (
    <Frame>
      <Treasure
        item={treasureIds.find((id) => id === selected) ?? 'compass'}
        key={state + selected}
        initial={state}
        title={course.title}
        count={course.count}
      >
        <Reef island={course.island} visitorKey="studio|100" size="thumb" />
      </Treasure>
    </Frame>
  )
}

function Frame({ children }: { children: React.ReactNode }) {
  const t = useTranslations('courseMap')
  return (
    <ScreenShell exitHref="/studio/course-map?state=complete" exitLabel={t('mapLabel')}>
      {children}
    </ScreenShell>
  )
}
