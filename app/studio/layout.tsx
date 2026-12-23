import { notFound } from 'next/navigation'
import { studioEnabled } from './_lib/studio-enabled'

// Request-time guard: a production build answers 404 for every studio path.
export const dynamic = 'force-dynamic'

export default function StudioLayout({ children }: { children: React.ReactNode }) {
  if (!studioEnabled(process.env.NODE_ENV)) notFound()
  return (
    <>
      <nav className="bg-ink px-4 py-1 text-sm text-white">
        <a href="/studio" className="inline-flex min-h-8 items-center font-bold">
          ← Studio
        </a>
      </nav>
      {children}
    </>
  )
}
