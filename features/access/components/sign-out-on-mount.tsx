'use client'

import { useEffect } from 'react'
import { signOutAction } from '@/features/access/actions/session-mutation-actions'

// A page render cannot clear cookies, so the access-lost page ends the session here.
export function SignOutOnMount() {
  useEffect(() => {
    void signOutAction()
  }, [])
  return null
}
