import Image from 'next/image'
import { initialOf } from '@/features/shared/avatars'

// The member's portrait, or a neutral circle with their initial until they pick one (E08-REQ-24.3).
// Decorative: the name or label beside it carries the meaning. Each portrait is its own <img>, because inline SVGs share gradient ids.
export function Avatar({
  avatar,
  displayName,
  size = 40,
}: {
  avatar: string | null
  displayName: string
  size?: number
}) {
  if (avatar) {
    return (
      <Image
        src={`/avatars/${avatar}.svg`}
        alt=""
        width={size}
        height={size}
        unoptimized
        data-avatar={avatar}
        className="shrink-0 rounded-full"
      />
    )
  }
  return (
    <span
      aria-hidden
      data-avatar="none"
      style={{ width: size, height: size }}
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-tile text-xl font-extrabold text-tile-ink"
    >
      {initialOf(displayName)}
    </span>
  )
}
