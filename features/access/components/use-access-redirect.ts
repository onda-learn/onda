'use client'

import { useRouter } from 'next/navigation'
import type { ErrorCode } from '@/server/result'

// Where an action's failure sends the member. Returns true when it navigated.
// `back` names the page that sign-in returns to, as in memberPage.
export function useAccessRedirect(back?: 'pair') {
  const router = useRouter()
  return (error: ErrorCode) => {
    const signIn = back === 'pair' ? '/sign-in?next=pair' : '/sign-in'
    const to = error === 'unauthenticated' ? signIn : error === 'forbidden' ? '/access-lost' : null
    if (to) router.replace(to)
    return to !== null
  }
}
