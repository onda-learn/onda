export function ScreenHeading({
  title,
  intro,
  ref,
}: {
  title: string
  intro?: string
  // Given one, the heading can take focus when it replaces what the member used.
  ref?: React.Ref<HTMLHeadingElement>
}) {
  return (
    <div className="mb-section">
      <h1 ref={ref} tabIndex={ref ? -1 : undefined} className="text-xl font-extrabold outline-none">
        {title}
      </h1>
      {intro && <p className="mt-2 text-muted">{intro}</p>}
    </div>
  )
}
