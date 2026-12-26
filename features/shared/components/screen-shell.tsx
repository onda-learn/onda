import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { BottomBar, type Nav } from '@/features/shared/components/bottom-bar'

// One white reading column on a pale surround. The exit stays visible in the header.
// `nav` adds the bottom bar and the room beneath the content for it (E06-REQ-10.1). From 761 px the bar is a left rail
// and the page keeps its room beside it (E08-REQ-25). `width` is how far the column grows from 761 px: a reading
// `column` (640 px), the `media` width of a lesson video (820 px, so the action stays in view at 800 px tall) or the `wide` container (1190 px).
const WIDTH = { column: 'wide:max-w-[640px]', media: 'wide:max-w-[900px]', wide: 'wide:max-w-[1190px]' }

export function ScreenShell({
  children,
  exitHref,
  exitLabel,
  nav,
  width = 'column',
  homeLink = true,
}: {
  children: React.ReactNode
  exitHref?: string
  exitLabel?: string
  nav?: Nav
  width?: keyof typeof WIDTH
  // Off where a stray tap on the mark would lose unsaved edits.
  homeLink?: boolean
}) {
  const t = useTranslations('shell')
  const mark = <Image src="/brand/onda.svg" alt={t('brand')} width={93} height={31} priority unoptimized />
  return (
    <div className={`min-h-dvh bg-page min-[600px]:py-6 ${nav ? 'wide:pl-28' : ''}`}>
      <main
        className={`mx-auto flex min-h-dvh w-full max-w-column flex-col bg-surface px-compact min-[366px]:px-gutter min-[600px]:min-h-[calc(100dvh-3rem)] min-[600px]:rounded-xl min-[600px]:px-wide wide:px-10 ${WIDTH[width]} ${nav ? 'pb-[calc(5rem+env(safe-area-inset-bottom))] wide:pb-[max(1.25rem,env(safe-area-inset-bottom))] wide:pt-8' : 'pb-[max(1.25rem,env(safe-area-inset-bottom))]'}`}
      >
        <header
          className={`flex h-[52px] shrink-0 items-center justify-between gap-3 ${nav ? 'wide:hidden' : 'wide:h-[68px]'}`}
        >
          {/* The wordmark stays at least 72px wide (brand guide). */}
          {homeLink ? (
            <a href={nav?.base ? `${nav.base}/home` : '/'} className="inline-flex min-h-11 items-center">
              {mark}
            </a>
          ) : (
            mark
          )}
          {exitHref && (
            <a href={exitHref} className="inline-flex min-h-11 items-center px-1 text-sm font-bold text-muted">
              {exitLabel ?? t('lessons')}
            </a>
          )}
        </header>
        {children}
      </main>
      {nav && <BottomBar {...nav} />}
    </div>
  )
}
