import { useTranslations } from 'next-intl'

// One reading column on every screen width. The exit stays visible in the header.
export function ScreenShell({ children, exitHref }: { children: React.ReactNode; exitHref?: string }) {
  const t = useTranslations('shell')
  return (
    <div className="min-h-dvh bg-page">
      <main className="mx-auto flex min-h-dvh w-full max-w-[530px] flex-col bg-white px-4 pb-5 min-[366px]:px-5 min-[600px]:px-7">
        <header className="flex h-[68px] shrink-0 items-center justify-between gap-3">
          <span className="text-[31px] font-black tracking-[-2px] text-brand">{t('brand')}</span>
          {exitHref && (
            <a href={exitHref} className="inline-flex min-h-11 items-center px-1 text-sm font-bold text-muted">
              {t('lessons')}
            </a>
          )}
        </header>
        {children}
      </main>
    </div>
  )
}
