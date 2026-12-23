'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { saveAvatarAction, updateNamesAction } from '@/features/access/actions/member-mutation-actions'
import { signOutAction } from '@/features/access/actions/session-mutation-actions'
import { ProfileForm, type ProfileStatus } from '@/features/access/components/profile-form'
import { useAccessRedirect } from '@/features/access/components/use-access-redirect'
import type { AvatarId } from '@/features/shared/avatars'

export function ProfileScreen({
  displayName,
  nickname,
  avatar,
  children,
}: {
  displayName: string
  nickname: string | null
  avatar: string | null
  children?: React.ReactNode
}) {
  const router = useRouter()
  const redirectOnLoss = useAccessRedirect()
  const [status, setStatus] = useState<ProfileStatus>('idle')
  const [picked, setPicked] = useState(avatar)
  const [avatarError, setAvatarError] = useState(false)

  async function save(form: FormData) {
    setStatus('saving')
    const result = await updateNamesAction(form)
    if (result.success) return setStatus('saved')
    if (!redirectOnLoss(result.error)) setStatus('error')
  }

  // The portrait saves as soon as it is picked and stays selected; a failed save puts the old one back.
  async function pick(id: AvatarId) {
    const before = picked
    setPicked(id)
    setAvatarError(false)
    const result = await saveAvatarAction(id)
    if (result.success) return setStatus('saved')
    setPicked(before)
    if (!redirectOnLoss(result.error)) setAvatarError(true)
  }

  async function leave() {
    await signOutAction()
    router.replace('/sign-in')
  }

  return (
    <ProfileForm
      status={status}
      displayName={displayName}
      nickname={nickname}
      avatar={picked}
      avatarError={avatarError}
      onPickAvatar={(id) => void pick(id)}
      onSubmit={(f) => void save(f)}
      onSignOut={() => void leave()}
    >
      {children}
    </ProfileForm>
  )
}
