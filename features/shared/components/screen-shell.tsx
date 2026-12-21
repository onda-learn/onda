import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { BottomBar, type Nav } from '@/features/shared/components/bottom-bar'

// One white reading column on a pale surround. The exit stays visible in the header.
// `nav` adds the bottom bar and the room beneath the content for it (E06-REQ-10.1).
export function ScreenShell({ children, exitHref, nav }: { children: React.ReactNode; exitHref?: string; nav?: Nav }) {
  const t = useTranslations('shell')
  return (
    <div className="min-h-dvh bg-page min-[600px]:py-6">
      <main
        className={`mx-auto flex min-h-dvh w-full max-w-column flex-col bg-surface px-compact min-[366px]:px-gutter min-[600px]:min-h-[calc(100dvh-3rem)] min-[600px]:rounded-xl min-[600px]:px-wide ${nav ? 'pb-[calc(5rem+env(safe-area-inset-bottom))]' : 'pb-[max(1.25rem,env(safe-area-inset-bottom))]'}`}
      >
        <header className="flex h-[68px] shrink-0 items-center justify-between gap-3">
          {/* The wordmark stays at least 72px wide (brand guide). */}
          <Image src="/brand/onda.svg" alt={t('brand')} width={93} height={31} priority unoptimized />
          {exitHref && (
            <a href={exitHref} className="inline-flex min-h-11 items-center px-1 text-support font-bold text-muted">
              {t('lessons')}
            </a>
          )}
        </header>
        {children}
      </main>
      {nav && <BottomBar {...nav} />}
    </div>
  )
}
