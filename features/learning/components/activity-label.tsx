// The optional title and short description of one activity. With neither, nothing renders.
export function ActivityLabel({
  title,
  description,
  as: Title = 'h2',
  className = 'mb-4',
}: {
  title?: string | null
  description?: string | null
  // Not a heading where the screen's h1 comes after it.
  as?: 'h2' | 'h3' | 'p'
  className?: string
}) {
  if (!title && !description) return null
  return (
    <div className={`break-words ${className}`}>
      {title && <Title className="text-base font-bold">{title}</Title>}
      {description && <p className="text-sm text-muted">{description}</p>}
    </div>
  )
}
