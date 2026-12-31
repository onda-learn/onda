import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { treasureThumb, type TreasureId } from '@/features/ocean/services/treasures'
import { Avatar } from '@/features/shared/components/avatar'
import { QuietAction } from '@/features/shared/components/actions'

export type MemberRow = {
  id: string
  name: string
  avatar: string | null
  isYou: boolean
  treasures: TreasureId[]
  href: string
}

// `members` is null when the read failed.
export function MemberList({ members, retryHref }: { members: MemberRow[] | null; retryHref: string }) {
  const t = useTranslations('members')
  const retry = useTranslations('courseTreasure')
  const names = useTranslations('treasureNames')
  return (
    <div className="flex flex-col">
      <h1 className="mb-2 text-xl font-extrabold">{t('title')}</h1>
      {members === null ? (
        <>
          <p role="alert">{t('loadError')}</p>
          <QuietAction href={retryHref}>{retry('retry')}</QuietAction>
        </>
      ) : (
        <ul>
          {members.map((member) => {
            const shown = member.treasures.slice(0, 16)
            return (
              <li key={member.id} className="border-b border-border">
                <a
                  href={member.href}
                  className={`-mx-2 flex min-h-11 items-center gap-3 rounded-lg px-2 py-3 ${member.isYou ? 'bg-selected' : ''}`}
                >
                  <Avatar avatar={member.avatar} displayName={member.name} size={48} />
                  <span className="min-w-0 flex-1 break-words">
                    <span className="font-extrabold">{member.name}</span>
                    {member.isYou && <span className="ml-2 text-sm text-muted">{t('you')}</span>}
                    {shown.length > 0 && (
                      <span className="mt-1 flex flex-wrap gap-1">
                        {shown.map((id, i) => (
                          // react-doctor-disable-next-line react-doctor/no-array-index-as-key -- the same treasure can be found twice
                          <Image key={i} alt="" width={24} height={24} unoptimized src={treasureThumb(id)} />
                        ))}
                        <span className="sr-only">
                          {t('treasures')}: {shown.map((id) => names(id)).join(', ')}
                        </span>
                      </span>
                    )}
                  </span>
                  <span aria-hidden className="font-bold text-muted">
                    ›
                  </span>
                </a>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
