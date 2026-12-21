export function ScreenHeading({ tag, title, intro }: { tag?: string; title: string; intro?: string }) {
  return (
    <div className="mb-5">
      {tag && <p className="text-xs font-extrabold uppercase tracking-[1.35px] text-brand">{tag}</p>}
      <h1 className="mt-1.5 text-[23px] font-extrabold leading-[1.18] tracking-[-0.9px] min-[366px]:text-[26px]">{title}</h1>
      {intro && <p className="mt-2 text-muted">{intro}</p>}
    </div>
  )
}
