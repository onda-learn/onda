import { MayCorner } from '@/features/companion/components/may-control'
import { MockHomeMay } from '../_lib/mock-home-may'
import { ProfileForm, type ProfileStatus } from '@/features/access/components/profile-form'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { MockShare } from '../_lib/mock-share'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf, type StateOf } from '../screens'
import { longMemory, memory } from './_data/memory'
import { MockMayMemory } from './mock-memory'
import { MockMyLessons } from './mock-lessons'
import { lessons, longLessons, toReview, updateLessons } from './_data/lessons'
import { LessonsToReview } from '@/features/lessons/components/lessons-to-review'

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
  'lessons-confirm-share': 'idle',
  'lessons-unmet': 'idle',
  'lessons-remove': 'idle',
  'lessons-failed': 'idle',
  'lessons-share': 'idle',
  'lessons-updates': 'idle',
  'lessons-confirm-update': 'idle',
  'lessons-confirm-update-delete': 'idle',
  'review-list': 'idle',
  'review-empty': 'idle',
  full: 'idle',
  may: 'idle',
}

// The lesson each confirmation asks about: the first draft, the one waiting for review.
const CONFIRMING: Partial<Record<StateOf<'profile'>, { kind: 'delete' | 'share' | 'remove'; id: string }>> = {
  'lessons-confirm': { kind: 'delete', id: lessons[0]!.id },
  'lessons-confirm-share': { kind: 'share', id: lessons[0]!.id },
  'lessons-remove': { kind: 'remove', id: lessons[2]!.id },
  'lessons-confirm-update': { kind: 'share', id: updateLessons[0]!.id },
  'lessons-confirm-update-delete': { kind: 'delete', id: updateLessons[0]!.id },
}

// `form` is the profile with no model configured: the section stays out. The memory states show it.
export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('profile'), (await searchParams).state)
  const full = state === 'full'
  const updating = state === 'lessons-updates' || state.startsWith('lessons-confirm-update')
  const sharing = full || updating || state === 'lessons-share'
  const initial =
    state === 'memory-empty' ? { memories: [], journal: [] } : state === 'memory-long' ? longMemory : memory
  return (
    <ScreenShell nav={{ base: '/studio' }}>
      {(full || state === 'may') && (
        <MayCorner>
          <MockHomeMay returnTo="profile" />
        </MayCorner>
      )}
      <ProfileForm
        status={STATUS[state]}
        displayName="Lan"
        nickname={null}
        avatar={state === 'chosen' ? 'turtle' : null}
        avatarError={state === 'avatar-error'}
        languageHref="/studio/language"
        privacyHref="/studio/privacy"
        pairHref="/studio/pair"
      >
        {(full || state.startsWith('review')) && (
          <LessonsToReview
            lessons={state === 'review-empty' ? [] : toReview}
            reviewHref={() => '/studio/lesson-review'}
          />
        )}

        <MockMyLessons
          share={sharing ? <MockShare /> : undefined}
          openHref={sharing ? '/studio/draft?state=drafted&lesson={id}' : undefined}
          initial={
            state === 'lessons-empty' || (!full && !state.startsWith('lessons'))
              ? []
              : state === 'lessons-long'
                ? longLessons
                : updating
                  ? updateLessons
                  : lessons
          }
          failed={state === 'lessons-failed'}
          confirming={CONFIRMING[state] ?? null}
          unmet={state === 'lessons-unmet' ? ['lesson_has_quiz', 'question_two_choices'] : null}
        />
        {(full || state.startsWith('memory')) && (
          <MockMayMemory initial={initial} failed={state === 'memory-failed'} confirming={state === 'memory-confirm'} />
        )}
      </ProfileForm>
    </ScreenShell>
  )
}
