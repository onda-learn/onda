export function ScreenHeading({ title, intro }: { title: string; intro?: string }) {
  return (
    <div className="mb-section">
      <h1 className="text-xl font-extrabold">{title}</h1>
      {intro && <p className="mt-2 text-muted">{intro}</p>}
    </div>
  )
}
