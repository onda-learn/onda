import { redirect } from 'next/navigation'
import { memberPage } from '@/features/access/components/member-page'
import { declinedTexts } from '@/features/companion/services/declined-texts'
import { getDraftConversation } from '@/features/companion/services/lesson-conversation'
import { lessonFailure } from '@/features/learning/components/lesson-failure'
import { shareLessonAction } from '@/features/lessons/actions/lesson-sharing-mutation-actions'
import { DraftScreen } from '@/features/lessons/components/draft-screen'
import { serverImageReads } from '@/features/lessons/services/draft-image-reads'
import { getDraftView } from '@/features/lessons/services/draft-view'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { isModelConfigured } from '@/server/agents/gateway'

// The member's draft and their conversation with Mây about it (E11-REQ-20, 26). With no model configured there is nothing to talk to, so the member returns to My lessons.
export default async function Page({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await params
  return memberPage(async ({ client, memberId }) => {
    if (!isModelConfigured(undefined, 'tool-heavy')) redirect('/profile')
    const [draft, conversation] = await Promise.all([
      getDraftView(client, memberId, lessonId, serverImageReads),
      getDraftConversation(client, memberId, lessonId),
    ])
    if (!draft.success) return lessonFailure(draft.error)
    if (!conversation.success) return lessonFailure(conversation.error)
    return (
      <ScreenShell width="wide" homeLink={false}>
        <DraftScreen
          initial={draft.data}
          conversation={conversation.data}
          declined={declinedTexts()}
          share={shareLessonAction}
        />
      </ScreenShell>
    )
  })
}
