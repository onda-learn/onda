'use client'

import { useRouter } from 'next/navigation'
import type { ErrorCode } from '@/server/result'

// Where an action's failure sends the member. Returns true when it navigated.
export function useAccessRedirect() {
  const router = useRouter()
  return (error: ErrorCode) => {
    const to = error === 'unauthenticated' ? '/sign-in' : error === 'forbidden' ? '/access-lost' : null
    if (to) router.replace(to)
    return to !== null
  }
}
