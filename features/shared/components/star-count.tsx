import Image from 'next/image'

// The star picture stands for the word. `label` keeps the full wording for screen readers.
export function StarCount({ children, label }: { children: string; label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap align-middle font-extrabold">
      <span aria-hidden={label ? true : undefined}>{children}</span>
      {label && <span className="sr-only">{label}</span>}
      <Image src="/rewards/star.svg" alt="" width={20} height={20} unoptimized className="shrink-0" />
    </span>
  )
}
