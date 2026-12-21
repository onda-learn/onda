import { LanguageSwitch } from '@/features/access/components/language-switch'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf } from '../screens'
import { locales } from './_data/locales'

export default async function Page({ searchParams }: StudioProps) {
  const current = pickState(statesOf('language'), (await searchParams).state)
  return (
    <ScreenShell exitHref="/studio/lessons">
      <LanguageSwitch key={current} current={current} locales={locales} doneHref="/studio/lessons" />
    </ScreenShell>
  )
}
