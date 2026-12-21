import Image from 'next/image'
import type { CSSProperties } from 'react'
import { useTranslations } from 'next-intl'
import { ScrollToHere } from '@/features/learning/components/scroll-to-here'
import type { CourseMap, MapLecture, Stop } from '@/features/learning/services/build-course-map'
import type { Theme } from '@/features/learning/theme'
import { ScreenHeading } from '@/features/shared/components/screen-heading'
import { Footer, PrimaryAction } from '@/features/shared/components/actions'

// The theme changes artwork and the sky only. Landmarks repeat when a course has more lectures than the theme has (E05-REQ-04.2).
// `--sky` is the solid night colour, `--accent` colours the path, the finished stops and the action, `--edge` is the action's lip.
// Text on the accent is always dark (#101537). The speckles are the stars.
const SPECKS = [
  'radial-gradient(1.5px 1.5px at 20px 30px,#fff,transparent)',
  'radial-gradient(1px 1px at 90px 120px,#fffc,transparent)',
  'radial-gradient(2px 2px at 160px 60px,#fffd,transparent)',
  'radial-gradient(1px 1px at 230px 170px,#fff9,transparent)',
  'radial-gradient(1.5px 1.5px at 280px 90px,#fff,transparent)',
  'radial-gradient(1px 1px at 50px 220px,#fff8,transparent)',
  'radial-gradient(1px 1px at 190px 250px,#fffb,transparent)',
].join(',')

const THEMES: Record<Theme, { sky: CSSProperties; landmarks: string[]; marker: string }> = {
  space: {
    sky: {
      '--sky': '#101537',
      '--accent': '#63f0d2',
      '--edge': '#27adab',
      backgroundImage: `${SPECKS},radial-gradient(ellipse at 72% 52%,#282169,transparent 55%),linear-gradient(130deg,#101537,#0b1030 66%,#141446)`,
    } as CSSProperties,
    landmarks: ['luna', 'aqua', 'nova', 'solis', 'vega'],
    marker: 'rocket',
  },
  islands: {
    sky: {
      '--sky': '#064467',
      '--accent': '#79f3ed',
      '--edge': '#2aa9b3',
      backgroundImage: `${SPECKS},linear-gradient(115deg,#064467,#066a80,#073a60)`,
    } as CSSProperties,
    landmarks: ['palm', 'falls', 'beacon'],
    marker: 'boat',
  },
  mountains: {
    sky: {
      '--sky': '#373370',
      '--accent': '#ffd38a',
      '--edge': '#c9923f',
      backgroundImage: `${SPECKS},linear-gradient(115deg,#373370,#6052ad,#483779)`,
    } as CSSProperties,
    landmarks: ['camp', 'lodge', 'summit'],
    marker: 'pack',
  },
}

// The path winds across these horizontal positions (percent of the width), in course order.
const WINDING = [30, 68, 76, 36, 24, 62]
const LANDMARK_AT = [26, 72]
const LECTURE_ROW = 150
const STOP_ROW = 96
const SPECK_TILE = '300px 300px'

type Point = { kind: 'lecture'; lecture: MapLecture; index: number } | { kind: 'stop'; stop: Stop }

const toPoints = (lectures: MapLecture[]): Point[] =>
  lectures.flatMap((lecture, index): Point[] => [{ kind: 'lecture', lecture, index }, ...lecture.stops.map((stop): Point => ({ kind: 'stop', stop }))])

const rowHeight = (p: Point) => (p.kind === 'lecture' ? LECTURE_ROW : STOP_ROW)
const xOf = (p: Point, n: number) => (p.kind === 'lecture' ? LANDMARK_AT[p.index % LANDMARK_AT.length]! : WINDING[n % WINDING.length]!)

const TEXT = '[text-shadow:0_1px_8px_rgb(0_0_0/0.7)]'

const Check = ({ className }: { className: string }) => (
  <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
)

const Play = ({ className }: { className: string }) => (
  <svg aria-hidden viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M7 4.5q0-2 2-1l11 7q1.5 1 0 2l-11 7q-2 1-2-1Z" />
  </svg>
)

// One curve from this point up to the next, drawn behind the points. The map climbs: the course starts at the bottom.
function Segment({ from, to, height, reached }: { from: number; to: number; height: number; reached: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute bottom-1/2 left-0 w-full overflow-visible" style={{ height }}>
      <path
        d={`M${from} 100C${from} 50 ${to} 50 ${to} 0`}
        fill="none"
        strokeWidth={4}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        strokeDasharray={reached ? undefined : '1 10'}
        className={reached ? 'stroke-(--accent)' : 'stroke-white/45'}
      />
    </svg>
  )
}

const side = (x: number, near = false) => (x > 50 ? `right-full text-right ${near ? 'mr-1' : 'mr-3'}` : `left-full ${near ? 'ml-1' : 'ml-3'}`)

function Landmark({ lecture, art, x }: { lecture: MapLecture; art: string; x: number }) {
  const t = useTranslations('courseMap')
  const done = lecture.stops.filter((s) => s.state === 'done').length
  return (
    <div className="absolute top-1/2 size-24 -translate-x-1/2 -translate-y-1/2" style={{ left: `${x}%` }}>
      <Image src={art} alt="" width={96} height={96} unoptimized className={lecture.state === 'upcoming' ? 'opacity-70' : ''} />
      {lecture.state === 'completed' && (
        <span aria-hidden className="absolute bottom-1 right-1 grid size-7 place-items-center rounded-full border-[3px] border-(--sky) bg-(--accent) text-[#101537]">
          <Check className="size-4" />
        </span>
      )}
      <div className={`absolute top-1/2 w-max max-w-40 -translate-y-1/2 min-[366px]:max-w-44 ${TEXT} ${side(x, true)}`}>
        <h2 className="text-lg font-bold leading-tight text-white">{lecture.title}</h2>
        <p className="text-sm font-bold text-(--accent)">
          <span aria-hidden>
            {done}/{lecture.stops.length}
          </span>
          <span className="sr-only">{t('lectureCount', { done, total: lecture.stops.length })}</span>
        </p>
      </div>
    </div>
  )
}

const CIRCLE = {
  done: 'size-12 bg-(--accent) text-[#101537] shadow-[0_4px_rgb(0_0_0/0.35)]',
  current: 'size-16 border-4 border-(--accent) bg-[#183563] shadow-[0_0_0_6px_rgb(255_255_255/0.14),0_0_28px_rgb(99_240_210/0.5)]',
  upcoming: 'size-12 border-2 border-[#9996ed] bg-[#454586] text-white shadow-[0_4px_#282764]',
}

// The whole stop is one link. The icon shows its state; the same state is text for assistive technology, never colour alone (E05-REQ-05.1).
function StopLink({ stop, x, marker }: { stop: Stop; x: number; marker: string }) {
  const t = useTranslations('courseMap')
  const state = { done: t('stopDone'), current: t('stopCurrent'), upcoming: t('stopUpcoming') }[stop.state]
  return (
    <a href={stop.href} className={`absolute top-1/2 grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full ${CIRCLE[stop.state]}`} style={{ left: `${x}%` }}>
      {stop.state === 'done' && <Check className="size-6" />}
      {stop.state === 'upcoming' && <Play className="size-5" />}
      {stop.state === 'current' && <Image src={`/journey/${marker}`} alt="" width={40} height={40} unoptimized className="size-10 motion-safe:animate-marker-float" />}
      <span className={`absolute top-1/2 w-max max-w-40 -translate-y-1/2 min-[366px]:max-w-44 ${TEXT} ${side(x)}`}>
        <span className="sr-only">{state}: </span>
        <span className={`block text-sm font-bold uppercase tracking-wide ${stop.state === 'upcoming' ? 'text-[#c9cdf0]' : 'text-(--accent)'}`}>{t('lesson', { n: stop.number })}</span>
        <span className="block text-sm font-bold leading-tight text-white">{stop.title}</span>
      </span>
    </a>
  )
}

// The stars and the streak, as on the home page. A zero streak waits for the first learning day.
function Counters({ stars, streak }: { stars: number; streak: number }) {
  const t = useTranslations('ocean')
  const item = 'flex items-center gap-1.5 text-lg font-extrabold text-white'
  return (
    <ul className="flex items-center gap-4">
      {streak > 0 && (
        <li data-chip="streak" className={item}>
          <Image src="/rewards/streak.svg" alt="" width={24} height={24} unoptimized />
          <span aria-hidden>{streak}</span>
          <span className="sr-only">{t('streak', { count: streak })}</span>
        </li>
      )}
      <li data-chip="stars" className={item}>
        <Image src="/rewards/star.svg" alt="" width={24} height={24} unoptimized />
        <span aria-hidden>{stars}</span>
        <span className="sr-only">
          {t('stars')}: {stars}
        </span>
      </li>
    </ul>
  )
}

export type CourseMapViewProps = {
  title: string
  theme: Theme
  map: CourseMap
  // Null when the reef read failed: the header then shows the way home only.
  counters: { stars: number; streak: number } | null
  // Where the Onda mark and the finished-course action lead. The studio mock passes its own.
  links?: { home: string; lessons: string }
}

// Course order is the reading and keyboard order. The path climbs, so the list is laid out from the bottom up. No stop is locked (INV-2).
export function CourseMapView({ title, theme, map, counters, links = { home: '/', lessons: '/lessons' } }: CourseMapViewProps) {
  const t = useTranslations('courseMap')
  const shell = useTranslations('shell')
  const { sky, landmarks, marker } = THEMES[theme]
  const points = toPoints(map.lectures)
  const hereAt = points.findIndex((p) => p.kind === 'stop' && p.stop.state === 'current')
  const percent = map.total === 0 ? 0 : Math.round((map.done / map.total) * 100)

  return (
    <main className="flex min-h-dvh flex-col text-white" style={{ ...sky, backgroundSize: `${Array(7).fill(SPECK_TILE).join(',')},auto,auto` }}>
      <div className="sticky top-0 z-20 bg-(--sky)/90 backdrop-blur-sm">
        <div className="mx-auto w-full max-w-column px-compact min-[366px]:px-gutter">
          <header className="flex h-16 items-center justify-between gap-3">
            <a href={links.home} aria-label={shell('home')} className="inline-flex min-h-11 items-center">
              <Image src="/brand/onda-reverse.svg" alt="" width={84} height={28} priority unoptimized />
            </a>
            {counters && <Counters {...counters} />}
          </header>
          <div className="pb-3">
            <h1 className="text-xl font-bold leading-tight">{title}</h1>
            <p className="mb-1.5 mt-1 text-sm font-bold text-[#c9cdf0]">
              <span aria-hidden>
                {map.done} / {map.total}
              </span>
              <span className="sr-only">{t('progress', { done: map.done, total: map.total })}</span>
            </p>
            <div aria-hidden className="h-2 overflow-hidden rounded-full bg-white/20">
              <div className="h-full rounded-full bg-(--accent)" style={{ width: `${percent}%` }} />
            </div>
          </div>
        </div>
      </div>
      <div className="mx-auto w-full max-w-column flex-1 px-compact pb-6 pt-4 min-[366px]:px-gutter">
        <ol role="list" aria-label={t('mapLabel')} className="flex min-h-full flex-col-reverse">
          {points.map((p, n) => {
            const next = points[n + 1]
            // The path is lit up to the current stop, or to the end when the course is done.
            const reached = map.complete || n < hereAt
            return (
              <li key={p.kind === 'lecture' ? p.lecture.id : p.stop.lessonId} className="relative shrink-0" style={{ height: rowHeight(p) }}>
                {next && <Segment from={xOf(p, n)} to={xOf(next, n + 1)} height={(rowHeight(p) + rowHeight(next)) / 2} reached={reached} />}
                {p.kind === 'lecture' ? (
                  <Landmark lecture={p.lecture} art={`/journey/${theme}/${landmarks[p.index % landmarks.length]}.svg`} x={xOf(p, n)} />
                ) : (
                  <>
                    <StopLink stop={p.stop} x={xOf(p, n)} marker={`${theme}/${marker}.svg`} />
                    {p.stop.state === 'current' && <ScrollToHere />}
                  </>
                )}
              </li>
            )
          })}
        </ol>
      </div>
      <div className="sticky bottom-0 z-20 bg-(--sky)/90 backdrop-blur-sm">
        <div className="mx-auto w-full max-w-column px-compact pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 min-[366px]:px-gutter">
          {map.current ? (
            <a
              href={map.current.href}
              className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-md bg-(--accent) px-4 text-base font-bold text-[#101537] shadow-[0_5px_var(--edge)] motion-safe:active:translate-y-0.5"
            >
              <span>{t('continue', { n: map.current.number })}</span>
              <span aria-hidden>→</span>
              <span className="sr-only">: {map.current.title}</span>
            </a>
          ) : (
            map.complete && (
              <div className="flex items-center justify-between gap-3">
                <p className="flex items-center gap-2 text-base font-bold text-(--accent)">
                  <Check className="size-6" />
                  {t('completeTitle')}
                </p>
                <a href={links.lessons} className="inline-flex min-h-11 items-center rounded-md border-2 border-(--accent) px-4 text-base font-bold text-(--accent)">
                  {t('allLessons')}
                </a>
              </div>
            )
          )}
        </div>
      </div>
    </main>
  )
}

export function CourseNotFound() {
  const t = useTranslations('courseMap')
  return (
    <>
      <ScreenHeading title={t('notFoundTitle')} intro={t('notFoundBody')} />
      <Footer>
        <PrimaryAction href="/lessons">{t('allLessons')}</PrimaryAction>
      </Footer>
    </>
  )
}
