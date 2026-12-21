'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { updateNamesAction } from '@/features/access/actions/member-mutation-actions'
import { signOutAction } from '@/features/access/actions/session-mutation-actions'
import { ProfileForm, type ProfileStatus } from '@/features/access/components/profile-form'
import { useAccessRedirect } from '@/features/access/components/use-access-redirect'

export function ProfileScreen({ displayName, nickname }: { displayName: string; nickname: string | null }) {
  const router = useRouter()
  const redirectOnLoss = useAccessRedirect()
  const [status, setStatus] = useState<ProfileStatus>('idle')

  async function save(form: FormData) {
    setStatus('saving')
    const result = await updateNamesAction(form)
    if (result.success) return setStatus('saved')
    if (!redirectOnLoss(result.error)) setStatus('error')
  }

  async function leave() {
    await signOutAction()
    router.replace('/sign-in')
  }

  return <ProfileForm status={status} displayName={displayName} nickname={nickname} onSubmit={(f) => void save(f)} onSignOut={() => void leave()} />
}
