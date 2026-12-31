import { useTranslations } from 'next-intl'

// The title and short description of one activity, both optional, and whether the learner may leave it out.
export function ActivityLabel({
  title,
  description,
  isOptional,
  as: Title = 'h2',
  className = 'mb-4',
}: {
  title?: string | null
  description?: string | null
  isOptional?: boolean
  // Not a heading where the screen's h1 comes after it.
  as?: 'h2' | 'h3' | 'p'
  className?: string
}) {
  const t = useTranslations('lesson')
  if (!title && !description && !isOptional) return null
  return (
    <div className={`break-words ${className}`}>
      {title && <Title className="text-base font-bold">{title}</Title>}
      {description && <p className="text-sm text-muted">{description}</p>}
      {isOptional && <p className="text-sm text-muted">{t('optional')}</p>}
    </div>
  )
}
