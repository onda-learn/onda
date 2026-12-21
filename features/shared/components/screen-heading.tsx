export function ScreenHeading({ tag, title, intro }: { tag?: string; title: string; intro?: string }) {
  return (
    <div className="mb-section">
      {tag && <p className="text-label font-extrabold uppercase tracking-[1.35px] text-primary">{tag}</p>}
      <h1 className="mt-1.5 text-title-compact font-extrabold min-[366px]:text-title">{title}</h1>
      {intro && <p className="mt-2 text-muted">{intro}</p>}
    </div>
  )
}
