import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { Avatar } from '@/features/shared/components/avatar'
import type { GreetingKey } from '@/features/ocean/services/greeting-key'

// The member's avatar and name, with one short line spoken by Mây (E06-REQ-08.2).
// Mây is decorative: the line is the text. With a model configured the caller passes `may`, a control on her picture. No line mentions a missed day, a lost streak or a deadline (INV-1).
export function HomeGreeting({ avatar, displayName, line, may }: { avatar: string | null; displayName: string; line: GreetingKey; may?: React.ReactNode }) {
  const t = useTranslations('home')
  return (
    <section data-greeting className="mb-3 flex items-center gap-3 wide:col-start-2">
      <Avatar avatar={avatar} displayName={displayName} size={44} />
      <div className="min-w-0 flex-1">
        <h1 className="break-words text-xl font-extrabold leading-tight">{displayName}</h1>
        <p className="mt-0.5 flex items-start gap-1.5 text-sm text-muted">
          {may ?? <Image src="/brand/may.svg" alt="" width={22} height={22} unoptimized className="mt-px shrink-0" />}
          <span data-greeting-line>{t(line)}</span>
        </p>
      </div>
    </section>
  )
}
