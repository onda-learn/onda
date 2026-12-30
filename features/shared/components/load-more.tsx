'use client'

import { useEffect, useRef } from 'react'
import { useTranslations } from 'next-intl'
import { QuietAction } from '@/features/shared/components/actions'
import { StateNotice } from '@/features/shared/components/state-notice'

// The end of a paged list: it loads the next page as it nears the screen. The button does the same by hand.
export function LoadMore({
  hasMore,
  loading,
  failed,
  onMore,
  onRetry,
}: {
  hasMore: boolean
  loading: boolean
  failed: boolean
  onMore: () => void
  onRetry: () => void
}) {
  const t = useTranslations('list')
  const end = useRef<HTMLDivElement>(null)
  // A new observer reports at once, so a short page on a tall screen loads again when the load before it ends.
  useEffect(() => {
    if (loading || failed || !hasMore || !end.current || !('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && onMore(), {
      rootMargin: '600px',
    })
    observer.observe(end.current)
    return () => observer.disconnect()
  }, [hasMore, loading, failed, onMore])

  if (!hasMore && !failed && !loading) return null
  return (
    <div ref={end} className="flex flex-col items-center gap-2 pt-4">
      {failed && <StateNotice tone="warning">{t('failed')}</StateNotice>}
      {/* One button for every state, never disabled, so it keeps the keyboard focus. The list ignores a press while it loads. */}
      <QuietAction onClick={failed ? onRetry : onMore}>
        {failed ? t('retry') : loading ? t('loading') : t('more')}
      </QuietAction>
      <p role="status" className="sr-only">
        {loading ? t('loading') : ''}
      </p>
    </div>
  )
}
