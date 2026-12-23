import { MayControl, MayCorner } from '@/features/companion/components/may-control'
import { ProfileForm, type ProfileStatus } from '@/features/access/components/profile-form'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { MockShare } from '../_lib/mock-share'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf, type StateOf } from '../screens'
import { longMemory, memory } from './_data/memory'
import { MockMayMemory } from './mock-memory'
import { MockMyLessons } from './mock-lessons'
import { lessons, longLessons } from './_data/lessons'

const STATUS: Record<StateOf<'profile'>, ProfileStatus> = {
  form: 'idle',
  saving: 'saving',
  saved: 'saved',
  error: 'error',
  chosen: 'idle',
  'avatar-error': 'idle',
  memory: 'idle',
  'memory-long': 'idle',
  'memory-empty': 'idle',
  'memory-confirm': 'idle',
  'memory-failed': 'idle',
  lessons: 'idle',
  'lessons-empty': 'idle',
  'lessons-long': 'idle',
  'lessons-confirm': 'idle',
  'lessons-failed': 'idle',
  'lessons-share': 'idle',
  may: 'idle',
}

// `form` is the profile with no model configured: the section stays out. The memory states show it.
export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('profile'), (await searchParams).state)
  const initial = state === 'memory-empty' ? { memories: [], journal: [] } : state === 'memory-long' ? longMemory : memory
  return (
    <ScreenShell nav={{ current: 'me', base: '/studio' }}>
      {state === 'may' && <MayCorner><MayControl /></MayCorner>}
      <ProfileForm status={STATUS[state]} displayName="Lan" nickname={null} avatar={state === 'chosen' ? 'turtle' : null} avatarError={state === 'avatar-error'} languageHref="/studio/language" privacyHref="/studio/privacy">
        {state.startsWith('lessons') && (
          <MockMyLessons share={state === 'lessons-share' ? <MockShare /> : undefined} openHref={state === 'lessons-share' ? '/studio/draft?state=drafted&lesson={id}' : undefined} initial={state === 'lessons-empty' ? [] : state === 'lessons-long' ? longLessons : lessons} failed={state === 'lessons-failed'} confirming={state === 'lessons-confirm' ? lessons[0]!.id : null} />
        )}
        {state.startsWith('memory') && (
          <MockMayMemory initial={initial} failed={state === 'memory-failed'} confirming={state === 'memory-confirm'} />
        )}
      </ProfileForm>
    </ScreenShell>
  )
}
