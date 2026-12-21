'use client'

import { useRouter } from 'next/navigation'
import { useAccessRedirect } from '@/features/access/components/use-access-redirect'
import type { ErrorCode } from '@/server/result'

// Where a learning action's failure sends the member. Returns true when it did.
// A signed-out or suspended member leaves; a lesson that is gone re-renders as the access-lost state.
export function useLearningFailure() {
  const router = useRouter()
  const toAccess = useAccessRedirect()
  return (error: ErrorCode) => {
    if (toAccess(error)) return true
    if (error !== 'not_found') return false
    router.refresh()
    return true
  }
}
