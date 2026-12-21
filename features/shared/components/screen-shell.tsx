import Image from 'next/image'
import { useTranslations } from 'next-intl'

// One white reading column on a pale surround. The exit stays visible in the header.
export function ScreenShell({ children, exitHref }: { children: React.ReactNode; exitHref?: string }) {
  const t = useTranslations('shell')
  return (
    <div className="min-h-dvh bg-page min-[600px]:py-6">
      <main className="mx-auto flex min-h-dvh w-full max-w-column flex-col bg-surface px-compact pb-[max(1.25rem,env(safe-area-inset-bottom))] min-[366px]:px-gutter min-[600px]:min-h-[calc(100dvh-3rem)] min-[600px]:rounded-xl min-[600px]:px-wide">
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
    </div>
  )
}
