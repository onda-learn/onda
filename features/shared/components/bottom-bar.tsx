import Image from 'next/image'
import { useTranslations } from 'next-intl'

export type NavItem = 'home' | 'explore' | 'lessons' | 'members'
// `base` puts the links under another path, so a mock links to mocks.
// A screen that is no item of the bar, such as Me, passes no `current`: no item is marked.
export type Nav = { current?: NavItem; base?: string }

// Small original icons in the ink color of the label. Decorative: the label beside each carries the name.
const ICONS: Record<NavItem, React.ReactNode> = {
  home: (
    <>
      <path d="M3 11.5 12 4l9 7.5" />
      <path d="M5.5 10v9.5h13V10" />
      <path d="M10 19.5v-5h4v5" />
    </>
  ),
  lessons: (
    <>
      <path d="M9 6h11M9 12h11M9 18h11" />
      <circle cx="4.5" cy="6" r="1" />
      <circle cx="4.5" cy="12" r="1" />
      <circle cx="4.5" cy="18" r="1" />
    </>
  ),
  explore: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m15.5 8.5-2 5-5 2 2-5z" />
    </>
  ),
  members: (
    <>
      <circle cx="9" cy="8.5" r="3.2" />
      <path d="M3.5 19c.5-3.2 2.7-5 5.5-5s5 1.8 5.5 5" />
      <circle cx="16.8" cy="9.5" r="2.4" />
      <path d="M16.5 14.2c2.3.2 3.8 1.8 4.2 4.3" />
    </>
  ),
}

const ORDER: NavItem[] = ['home', 'explore', 'lessons', 'members']

// The places a learner returns to (E06-REQ-10.1). Fixed to the bottom edge. The screen shell keeps its content clear of it.
// From 761 px the same links stand in a left rail under the Onda mark (E08-REQ-25).
export function BottomBar({ current, base = '' }: Nav) {
  const t = useTranslations('nav')
  const brand = useTranslations('shell')
  const hrefs: Record<NavItem, string> = {
    home: base ? `${base}/home` : '/',
    explore: `${base}/explore`,
    lessons: `${base}/lessons`,
    members: `${base}/members`,
  }
  return (
    <nav
      aria-label={t('label')}
      className="fixed inset-x-0 bottom-0 z-20 wide:inset-y-0 wide:right-auto wide:flex wide:w-28 wide:flex-col wide:border-r-2 wide:border-line wide:bg-surface"
    >
      <Image
        src="/brand/onda.svg"
        alt={brand('brand')}
        width={93}
        height={31}
        unoptimized
        className="mx-auto mb-6 mt-5 hidden wide:block"
      />
      <ul className="mx-auto flex max-w-column border-t-2 border-line bg-surface pb-[env(safe-area-inset-bottom)] wide:mx-0 wide:max-w-none wide:flex-col wide:gap-1 wide:border-t-0 wide:pb-0">
        {ORDER.map((item) => (
          <li key={item} className="flex-1 wide:flex-none">
            <a
              href={hrefs[item]}
              aria-current={item === current ? 'page' : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 text-sm ${item === current ? 'font-extrabold text-ink' : 'font-bold text-muted'}`}
            >
              <span
                className={`flex h-7 w-12 items-center justify-center rounded-full ${item === current ? 'bg-selected' : ''}`}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="22"
                  height="22"
                  aria-hidden
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  {ICONS[item]}
                </svg>
              </span>
              {t(item)}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
