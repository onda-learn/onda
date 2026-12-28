'use client'

import { useParams, useRouter } from 'next/navigation'
import { useAccessRedirect } from '@/features/access/components/use-access-redirect'
import type { ErrorCode } from '@/server/result'

// Where a learning action's failure sends the member. Returns true when it did.
// A signed-out or suspended member leaves. On a lesson screen, something gone may be a step or a question that an update
// replaced, so the member goes to the current lesson, which shows not found when the lesson itself is gone.
// Elsewhere the screen re-renders as the access-lost state.
export function useLearningFailure() {
  const router = useRouter()
  const toAccess = useAccessRedirect()
  const { lessonId } = useParams<{ lessonId?: string }>() ?? {}
  return (error: ErrorCode) => {
    if (toAccess(error)) return true
    if (error !== 'not_found') return false
    if (lessonId) router.replace(`/lessons/${lessonId}`)
    else router.refresh()
    return true
  }
}
