import { useTranslations } from 'next-intl'

export function HomeView() {
  const t = useTranslations('home')
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-2 p-6">
      <h1 className="text-2xl font-semibold">{t('title')}</h1>
      <p className="text-neutral-600">{t('subtitle')}</p>
    </main>
  )
}
