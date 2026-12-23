'use client'

import { useTranslations } from 'next-intl'
import { avatarIds, type AvatarId } from '@/features/shared/avatars'
import { Avatar } from '@/features/shared/components/avatar'

// One native radio group: arrow keys move and select, each option is named by its label.
// The selected one also shows a check mark, so the state is not color alone (E08-REQ-24.6).
export function AvatarPicker({ value, onPick }: { value: string | null; onPick?: (id: AvatarId) => void }) {
  const t = useTranslations('profile')
  const names = useTranslations('avatars')
  return (
    <div role="radiogroup" aria-labelledby="avatar-label">
      <p id="avatar-label" className="text-sm font-bold">
        {t('avatar')}
      </p>
      <div className="mt-2 grid grid-cols-4 gap-x-2 gap-y-3">
        {avatarIds.map((id) => (
          <label
            key={id}
            className="relative flex min-h-11 min-w-11 cursor-pointer flex-col items-center gap-1 text-center text-sm font-bold [overflow-wrap:anywhere]"
          >
            <input
              type="radio"
              name="avatar"
              value={id}
              checked={value === id}
              onChange={() => onPick?.(id)}
              className="peer absolute inset-0 m-0 size-full cursor-pointer opacity-0"
            />
            <span className="rounded-full p-0.5 outline-primary peer-checked:outline-[3px] peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink">
              <Avatar avatar={id} displayName="" size={56} />
            </span>
            {value === id && (
              <span
                aria-hidden
                className="absolute right-1 top-0 flex size-5 items-center justify-center rounded-full bg-primary text-sm text-white"
              >
                ✓
              </span>
            )}
            <span>{names(id)}</span>
          </label>
        ))}
      </div>
    </div>
  )
}
