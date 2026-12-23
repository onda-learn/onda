import Image from 'next/image'
import { useTranslations } from 'next-intl'

// Mây's picture in the home greeting, as a control. The target is 44 px; the negative margin keeps the row as high as the line beside it.
export function MayControl(props: React.ComponentProps<'button'>) {
  const t = useTranslations('companion')
  return (
    <button
      type="button"
      aria-label={t('askTitle')}
      {...props}
      className="-mx-2.5 -my-3 grid size-11 shrink-0 place-items-center rounded-full"
    >
      <Image src="/brand/may.svg" alt="" width={22} height={22} unoptimized />
    </button>
  )
}

// The row that holds Mây's control at the top of a screen that has no greeting of her own.
export function MayCorner({ children }: { children: React.ReactNode }) {
  return <div className="mb-2 flex justify-end">{children}</div>
}
