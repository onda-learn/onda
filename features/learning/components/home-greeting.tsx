import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { Avatar } from '@/features/shared/components/avatar'
import type { GreetingKey } from '@/features/ocean/services/greeting-key'

// The member's avatar and name on the left, Mây and her one short line on the right (E06-REQ-08.2).
// Mây is decorative: the line is the text. With a model configured the caller passes `may`, a control on her picture, and its tap area covers the line too. No line mentions a missed day, a lost streak or a deadline (INV-1).
export function HomeGreeting({
  avatar,
  displayName,
  line,
  may,
  profileHref,
}: {
  avatar: string | null
  displayName: string
  line: GreetingKey
  may?: React.ReactNode
  profileHref: string
}) {
  const t = useTranslations('home')
  return (
    <section data-greeting className="mb-3 flex items-center justify-between gap-3 wide:col-start-2">
      {/* The learner, on the left: avatar and name are one link to Me. */}
      <a href={profileHref} data-learner className="flex min-h-14 min-w-0 flex-1 items-center gap-2.5">
        <Avatar avatar={avatar} displayName={displayName} size={56} />
        <h1 className="min-w-0 break-words text-xl font-extrabold leading-tight">{displayName}</h1>
        <span className="sr-only">{t('profileLink')}</span>
      </a>
      {/* Mây, on the right. */}
      <p
        data-may
        className="relative flex w-[44%] shrink-0 items-start gap-1.5 text-sm text-muted [&>button]:after:absolute [&>button]:after:-inset-y-3 [&>button]:after:inset-x-0"
      >
        {may ?? <Image src="/brand/may.svg" alt="" width={22} height={22} unoptimized className="mt-px shrink-0" />}
        <span data-greeting-line>{t(line)}</span>
      </p>
    </section>
  )
}
