import { MayEntry } from '@/features/companion/components/may-entry'
import { memberPage } from '@/features/access/components/member-page'
import { ProfileScreen } from '@/features/access/components/profile-screen'
import {
  removeAllMayMemoryAction,
  removeMayMemoryAction,
} from '@/features/companion/actions/may-memory-mutation-actions'
import { MayMemory } from '@/features/companion/components/may-memory'
import { mayMemoryForProfile } from '@/features/companion/services/may-memory'
import { createDraftAction, deleteDraftAction } from '@/features/lessons/actions/lesson-mutation-actions'
import {
  copyLessonAction,
  removeSharedLessonAction,
  shareLessonAction,
  startLessonUpdateAction,
} from '@/features/lessons/actions/lesson-sharing-mutation-actions'
import { LessonsToReview } from '@/features/lessons/components/lessons-to-review'
import { MyLessons } from '@/features/lessons/components/my-lessons'
import { ShareLesson } from '@/features/lessons/components/share-lesson'
import { listLessonsToReview } from '@/features/lessons/services/lesson-review'
import { listMyLessons } from '@/features/lessons/services/member-lessons'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { isModelConfigured } from '@/server/agents/gateway'

export default function Page() {
  return memberPage(async ({ client, memberId, profile }) => {
    const [memory, lessons, toReview] = await Promise.all([
      // With no model configured, or a failed read, the section stays out.
      mayMemoryForProfile(client, memberId),
      // A failed read leaves the section out, like the memory.
      listMyLessons(client, memberId),
      // Only an admin's call succeeds: the database refuses anyone else, and the section stays out.
      listLessonsToReview(client, memberId),
    ])
    // With no model for the author configured, there is no one to share with (E11-REQ-28).
    const sharing = isModelConfigured(undefined, 'tool-heavy')
    return (
      <ScreenShell nav={{}}>
        <MayEntry from="profile" />
        <ProfileScreen displayName={profile.display_name ?? ''} nickname={profile.nickname} avatar={profile.avatar}>
          {toReview.success && <LessonsToReview lessons={toReview.data} />}
          {lessons.success && (
            <MyLessons
              initial={lessons.data}
              actions={{
                remove: deleteDraftAction,
                share: shareLessonAction,
                copy: copyLessonAction,
                removeShared: removeSharedLessonAction,
                update: startLessonUpdateAction,
              }}
              share={sharing ? <ShareLesson create={createDraftAction} /> : undefined}
              openHref={sharing ? '/lessons/{id}/draft' : undefined}
            />
          )}
          {memory && <MayMemory initial={memory} remove={removeMayMemoryAction} removeAll={removeAllMayMemoryAction} />}
        </ProfileScreen>
      </ScreenShell>
    )
  })
}
