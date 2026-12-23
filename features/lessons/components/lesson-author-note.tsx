import { useTranslations } from 'next-intl'
import { Avatar } from '@/features/shared/components/avatar'

// Who wrote a lesson a member shared, and for a lesson no admin has approved yet, the mark that says so (E11-REQ-42, E11-REQ-48).
export function LessonAuthorNote({
  author,
  notReviewed,
}: {
  author: { displayName: string; avatar: string | null } | null
  notReviewed: boolean
}) {
  const t = useTranslations('lesson')
  if (!author && !notReviewed) return null
  return (
    <div className="flex items-center gap-2 text-sm">
      {author && <Avatar avatar={author.avatar} displayName={author.displayName} size={24} />}
      <p className="min-w-0 break-words">
        {author?.displayName && <span className="font-semibold">{t('authorBy', { name: author.displayName })}</span>}
        {author?.displayName && notReviewed && <span aria-hidden> · </span>}
        {notReviewed && <span className="text-muted">{t('notReviewed')}</span>}
      </p>
    </div>
  )
}
