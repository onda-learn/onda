'use client'

import Image from 'next/image'
import {
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentProps,
  type CSSProperties,
  type RefObject,
} from 'react'
import { useTranslations } from 'next-intl'
import { ScrollToHere } from '@/features/learning/components/scroll-to-here'
import { StageCard } from '@/features/learning/components/stage-card'
import { rowHeight, segmentHeight, toPoints, xOf, pointAlong } from '@/features/learning/map-layout'
import type { CourseMap, MapLecture, Stop } from '@/features/learning/services/build-course-map'
import type { Theme } from '@/features/learning/theme'
import { BACKDROPS, gradient } from '@/features/learning/theme-sky'
import { useMarkerTravel } from '@/features/learning/use-marker-travel'
import { ScreenHeading } from '@/features/shared/components/screen-heading'
import { ChestLink } from '@/features/ocean/components/chest-link'
import { Footer, PrimaryAction } from '@/features/shared/components/actions'
import { Dialog, DialogClose, DialogContent, DialogTitle } from '@/features/shared/components/ui/dialog'
import { Progress } from '@/features/shared/components/ui/progress'

// The theme changes artwork and the sky only. Landmarks repeat when a course has more lectures than the theme has (E05-REQ-04.2).
// `--sky` is the solid night colour, `--accent` colours the path, the finished stops and the action, `--edge` is the action's lip.
// Text on the accent is always dark (#101537). Space has stars (the speckles); islands and mountains draw their own sky in `BACKDROPS`.
const SPECKS = [
  'radial-gradient(1.5px 1.5px at 20px 30px,#fff,transparent)',
  'radial-gradient(1px 1px at 90px 120px,#fffc,transparent)',
  'radial-gradient(2px 2px at 160px 60px,#fffd,transparent)',
  'radial-gradient(1px 1px at 230px 170px,#fff9,transparent)',
  'radial-gradient(1.5px 1.5px at 280px 90px,#fff,transparent)',
  'radial-gradient(1px 1px at 50px 220px,#fff8,transparent)',
  'radial-gradient(1px 1px at 190px 250px,#fffb,transparent)',
].join(',')

const SPECK_TILE = '300px 300px'

const THEMES: Record<Theme, { sky: CSSProperties; landmarks: string[]; marker: string }> = {
  space: {
    sky: {
      '--sky': '#101537',
      '--accent': '#63f0d2',
      '--edge': '#27adab',
      backgroundImage: `${SPECKS},radial-gradient(ellipse at 72% 52%,#282169,transparent 55%),linear-gradient(130deg,#101537,#0b1030 66%,#141446)`,
      backgroundSize: `${Array(7).fill(SPECK_TILE).join(',')},auto,auto`,
    } as CSSProperties,
    landmarks: ['luna', 'aqua', 'nova', 'solis', 'vega'],
    marker: 'rocket',
  },
  islands: {
    sky: {
      '--sky': '#064467',
      '--accent': '#79f3ed',
      '--edge': '#2aa9b3',
    } as CSSProperties,
    landmarks: ['palm', 'falls', 'beacon'],
    marker: 'boat',
  },
  mountains: {
    sky: {
      '--sky': '#373370',
      '--accent': '#ffd38a',
      '--edge': '#c9923f',
    } as CSSProperties,
    landmarks: ['camp', 'lodge', 'summit'],
    marker: 'pack',
  },
}

const WIDE = '(min-width: 761px)'
const TEXT = '[text-shadow:0_1px_8px_rgb(0_0_0/0.7)]'

const Check = ({ className }: { className: string }) => (
  <svg
    aria-hidden
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={3.5}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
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
    <svg
      aria-hidden
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className="absolute bottom-1/2 left-0 w-full overflow-visible"
      style={{ height }}
    >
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

const side = (x: number) => (x > 50 ? 'right-full text-right' : 'left-full')

// The title is the button, and its tap area covers the stage number too. The picture opens the same stage for a pointer, so it stays out of the focus order.
function Landmark({
  lecture,
  art,
  x,
  place,
  total,
  selected,
  onChoose,
}: {
  lecture: MapLecture
  art: string
  x: number
  place: number
  total: number
  selected: boolean
  onChoose: (button: HTMLButtonElement) => void
}) {
  const t = useTranslations('courseMap')
  const title = useRef<HTMLButtonElement>(null)
  const choose = () => title.current && onChoose(title.current)
  return (
    <div className="absolute top-1/2 size-24 -translate-x-1/2 -translate-y-1/2" style={{ left: `${x}%` }}>
      <div
        aria-hidden
        onClick={choose}
        className={`relative size-full cursor-pointer rounded-full ${selected ? 'wide:ring-2 wide:ring-white/80' : ''}`}
      >
        <Image
          src={art}
          alt=""
          width={96}
          height={96}
          unoptimized
          className={lecture.state === 'upcoming' ? 'opacity-70' : ''}
        />
        {lecture.state === 'completed' && (
          <span className="absolute bottom-1 right-1 grid size-7 place-items-center rounded-full border-[3px] border-(--sky) bg-(--accent) text-[#101537]">
            <Check className="size-4" />
          </span>
        )}
      </div>
      <div
        className={`absolute top-1/2 w-max max-w-40 -translate-y-1/2 min-[366px]:max-w-44 ${TEXT} ${side(x)} ${x > 50 ? 'mr-1' : 'ml-1'}`}
      >
        <h2 className="text-lg font-bold leading-tight text-white">
          <button
            ref={title}
            type="button"
            onClick={choose}
            className="flex min-h-11 items-center text-inherit [text-align:inherit] after:absolute after:-inset-2"
          >
            {lecture.title}
          </button>
        </h2>
        <p className="text-sm font-bold text-(--accent)">
          <span aria-hidden>
            {place}/{total}
          </span>
          <span className="sr-only">{t('stage', { n: place, total })}</span>
        </p>
      </div>
    </div>
  )
}

const CIRCLE = {
  done: 'size-12 bg-(--accent) text-[#101537] shadow-[0_4px_rgb(0_0_0/0.35)]',
  current:
    'size-16 border-4 border-(--accent) bg-[#183563] shadow-[0_0_0_6px_rgb(255_255_255/0.14),0_0_28px_rgb(99_240_210/0.5)]',
  upcoming: 'size-12 border-2 border-[#9996ed] bg-[#454586] text-white shadow-[0_4px_#282764]',
}

// The whole stop is one link. The icon shows its state; the same state is text for assistive technology, never colour alone (E05-REQ-05.1).
// The tap area is 88 px high and joins the circle to the title. A row is 96 px, so two stops never overlap.
// While the marker travels in from the last stop, the current stop waits without it.
function StopLink({ stop, x, marker, waiting }: { stop: Stop; x: number; marker: string; waiting: boolean }) {
  const t = useTranslations('courseMap')
  const state = { done: t('stopDone'), current: t('stopCurrent'), upcoming: t('stopUpcoming') }[stop.state]
  return (
    <a
      href={stop.href}
      data-here={stop.state === 'current' ? '' : undefined}
      className={`absolute top-1/2 grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full before:absolute ${stop.state === 'current' ? 'before:-inset-4' : 'before:-inset-5'} ${CIRCLE[stop.state]}`}
      style={{ left: `${x}%` }}
    >
      {stop.state === 'done' && <Check className="size-6" />}
      {stop.state === 'upcoming' && <Play className="size-5" />}
      {stop.state === 'current' && (
        <Image
          src={`/journey/${marker}`}
          alt=""
          width={40}
          height={40}
          unoptimized
          className={`size-10 motion-safe:animate-marker-float ${waiting ? 'motion-safe:invisible' : ''}`}
        />
      )}
      <span
        className={`absolute top-1/2 w-max max-w-43 -translate-y-1/2 py-3 min-[366px]:max-w-47 ${TEXT} ${side(x)} ${x > 50 ? 'pr-3' : 'pl-3'}`}
      >
        <span className="sr-only">{state}: </span>
        <span
          className={`block text-sm font-bold uppercase tracking-wide ${stop.state === 'upcoming' ? 'text-[#c9cdf0]' : 'text-(--accent)'}`}
        >
          {t('lesson', { n: stop.number })}
        </span>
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
        <span className="sr-only">{t('stars', { count: stars })}</span>
      </li>
    </ul>
  )
}

function DriftingSky({ theme, drift }: { theme: Theme; drift: { file: string; size: readonly number[] } }) {
  return (
    <div
      aria-hidden
      className="sky-drift pointer-events-none absolute inset-0 -z-10"
      style={
        {
          backgroundImage: `url(/journey/${theme}/${drift.file})`,
          backgroundSize: `${drift.size.join('px ')}px`,
          '--drift': `${drift.size[0]}px 0`,
        } as CSSProperties
      }
    />
  )
}

// The path and its points, the first stage at the bottom.
function MapPath({
  list,
  flying,
  points,
  map,
  theme,
  selected,
  traveling,
  originAt,
  onChoose,
}: {
  list: RefObject<HTMLOListElement | null>
  flying: ReturnType<typeof useMarkerTravel>['marker']
  points: ReturnType<typeof toPoints>
  map: CourseMap
  theme: Theme
  selected: number
  traveling: boolean
  originAt: number
  onChoose: (index: number, from: HTMLElement) => void
}) {
  const t = useTranslations('courseMap')
  const { landmarks, marker } = THEMES[theme]
  const hereAt = points.findIndex((p) => p.kind === 'stop' && p.stop.state === 'current')
  return (
    <ol ref={list} role="list" aria-label={t('mapLabel')} className="relative flex min-h-full flex-col-reverse">
      {points.map((p, n) => {
        const next = points[n + 1]
        // The path is lit up to the current stop, or to the end when the course is done.
        const reached = map.complete || n < hereAt
        return (
          <li
            key={p.kind === 'lecture' ? p.lecture.id : p.stop.lessonId}
            className="relative shrink-0"
            style={{ height: rowHeight(p) }}
          >
            {next && (
              <Segment from={xOf(p, n)} to={xOf(next, n + 1)} height={segmentHeight(p, next)} reached={reached} />
            )}
            {p.kind === 'lecture' ? (
              <Landmark
                lecture={p.lecture}
                art={`/journey/${theme}/${landmarks[p.index % landmarks.length]}.svg`}
                x={xOf(p, n)}
                place={p.index + 1}
                total={map.lectures.length}
                selected={p.index === selected}
                onChoose={(button) => onChoose(p.index, button)}
              />
            ) : (
              <>
                <StopLink stop={p.stop} x={xOf(p, n)} marker={`${theme}/${marker}.svg`} waiting={traveling} />
                {p.stop.state === 'current' && <ScrollToHere />}
              </>
            )}
          </li>
        )
      })}
      {traveling && originAt >= 0 && (
        <li
          ref={flying}
          data-travel
          aria-hidden
          className="pointer-events-none absolute z-10 -translate-x-1/2 translate-y-1/2 motion-reduce:hidden"
          style={{ left: `${pointAlong(points, originAt).left}%`, bottom: pointAlong(points, originAt).bottom }}
        >
          <Image
            src={`/journey/${theme}/${marker}.svg`}
            alt=""
            width={40}
            height={40}
            unoptimized
            className="size-10"
          />
        </li>
      )}
    </ol>
  )
}

const PINNED =
  'flex min-h-[54px] w-full items-center justify-center gap-2 rounded-md bg-(--accent) px-4 text-base font-bold text-[#101537] shadow-[0_5px_var(--edge)] motion-safe:active:translate-y-0.5'

// The action at the bottom: continue to the current stop, or the finished course's quiz and way to all lessons.
function PinnedAction({
  map,
  lessons,
  quizHref,
  treasureHref,
}: {
  treasureHref: string | null
  map: CourseMap
  lessons: string
  quizHref: string | null
}) {
  const t = useTranslations('courseMap')
  const chest = useTranslations('courseTreasure')
  return (
    <div
      className={`sticky bottom-0 z-20 bg-(--sky)/90 backdrop-blur-sm wide:static wide:col-start-1 wide:row-start-3 wide:bg-transparent wide:backdrop-blur-none ${map.current ? 'wide:hidden' : ''}`}
    >
      <div className="mx-auto w-full max-w-column px-compact pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 min-[366px]:px-gutter wide:max-w-none wide:px-0 wide:pb-6">
        {map.current ? (
          <a href={map.current.href} className={PINNED}>
            <span>{t('continue', { n: map.current.number })}</span>
            <span aria-hidden>→</span>
            <span className="sr-only">: {map.current.title}</span>
          </a>
        ) : (
          map.complete && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <p className="flex items-center gap-2 text-base font-bold text-(--accent)">
                  <Check className="size-6" />
                  {t('completeTitle')}
                </p>
                <a
                  href={lessons}
                  className="inline-flex min-h-11 items-center rounded-md border-2 border-(--accent) px-4 text-base font-bold text-(--accent)"
                >
                  {t('allLessons')}
                </a>
              </div>
              {treasureHref && (
                <ChestLink className={PINNED} href={treasureHref}>
                  {chest('open')}
                </ChestLink>
              )}
              {quizHref && (
                <a href={quizHref} className={PINNED}>
                  <span>{t('quiz')}</span>
                  <span aria-hidden>→</span>
                </a>
              )}
            </div>
          )
        )}
      </div>
    </div>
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
  // The finished stop the marker travels from, already checked by `travelOrigin`. Null leaves the marker still.
  travelFrom?: string | null
  // The finished course's quiz. Null when none is offered.
  quizHref?: string | null
  treasureHref?: string | null
  // Opens the current stage's dialog at once. The studio mock uses it to show the card.
  showStage?: boolean
}

// Course order is the reading and keyboard order. The path climbs, so the list is laid out from the bottom up. No stop is locked (INV-2).
// Below 761 px the page scrolls and one action is pinned. From 761 px it is two columns: the summary and the selected stage's card on the
// left, the map on the right in its own scroll (E05-REQ-09). The grid below places the same elements for both.
export function CourseMapView({
  title,
  theme,
  map,
  counters,
  links = { home: '/', lessons: '/lessons' },
  travelFrom = null,
  quizHref = null,
  treasureHref = null,
  showStage = false,
}: CourseMapViewProps) {
  const t = useTranslations('courseMap')
  const shell = useTranslations('shell')
  const { sky } = THEMES[theme]
  const backdrop = BACKDROPS[theme]
  const still = backdrop && {
    backgroundImage: `url(/journey/${theme}/${backdrop.still.file}),${gradient(backdrop.stops)}`,
    backgroundSize: `${backdrop.still.size.join('px ')}px,auto`,
  }
  const points = toPoints(map.lectures)
  const percent = map.total === 0 ? 0 : Math.round((map.done / map.total) * 100)

  const ids = useId()
  const stageAt = map.lectures.findIndex((l) => l.state === 'current')
  const [selected, setSelected] = useState(stageAt >= 0 ? stageAt : Math.max(0, map.lectures.length - 1))
  const [open, setOpen] = useState(showStage)
  const opener = useRef<HTMLElement | null>(null)
  const list = useRef<HTMLOListElement>(null)
  const { marker: flying, traveling } = useMarkerTravel(points, travelFrom)
  const stage = map.lectures[selected]
  const originAt = travelFrom ? points.findIndex((p) => p.kind === 'stop' && p.stop.lessonId === travelFrom) : -1

  // A phone shows the stage as a dialog; a wide screen shows it in the left column, so there is nothing to open.
  // A phone that turns wide while the dialog is open: the card is in the column now.
  const wide = useSyncExternalStore(
    (notify) => {
      const query = matchMedia(WIDE)
      const change = () => {
        if (query.matches) setOpen(false)
        notify()
      }
      query.addEventListener('change', change)
      return () => query.removeEventListener('change', change)
    },
    () => matchMedia(WIDE).matches,
    () => false,
  )
  const choose = (index: number, from: HTMLElement) => {
    setSelected(index)
    if (wide) return
    opener.current = from
    setOpen(true)
  }

  const locate = () =>
    list.current?.querySelector('[data-here]')?.scrollIntoView({
      block: 'center',
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })

  const card = (props: Pick<ComponentProps<typeof StageCard>, 'titleId' | 'Title'>) =>
    stage && (
      <StageCard lecture={stage} place={selected + 1} total={map.lectures.length} current={map.current} {...props} />
    )

  return (
    <main
      className="relative isolate flex min-h-dvh flex-col text-white wide:h-dvh wide:overflow-hidden"
      style={{ ...sky, ...still }}
    >
      {backdrop && <DriftingSky theme={theme} drift={backdrop.drift} />}
      <div className="flex flex-1 flex-col wide:mx-auto wide:grid wide:min-h-0 wide:w-full wide:max-w-[1190px] wide:grid-cols-[38%_1fr] wide:grid-rows-[4rem_minmax(0,1fr)_auto] wide:gap-x-[5%] wide:px-9">
        <div className="sticky top-0 z-20 bg-(--sky)/90 backdrop-blur-sm wide:contents">
          <header className="mx-auto flex h-16 w-full max-w-column items-center justify-between gap-3 px-compact min-[366px]:px-gutter wide:col-span-2 wide:max-w-none wide:border-b wide:border-white/15 wide:px-0">
            <a href={links.home} aria-label={shell('home')} className="inline-flex min-h-11 items-center">
              <Image src="/brand/onda-reverse.svg" alt="" width={84} height={28} priority unoptimized />
            </a>
            {counters && <Counters {...counters} />}
          </header>
          <div className="relative mx-auto w-full max-w-column px-compact pb-3 min-[366px]:px-gutter wide:col-start-1 wide:row-start-2 wide:max-w-none wide:self-center wide:overflow-y-auto wide:px-0 wide:py-6 wide:[scrollbar-width:none]">
            <h1 className="pr-12 text-xl font-bold leading-tight wide:pr-0">{title}</h1>
            <p className="mb-1.5 mt-1 text-sm font-bold text-[#c9cdf0]">
              <span aria-hidden>
                {map.done} / {map.total}
              </span>
              <span className="sr-only">{t('progress', { done: map.done, total: map.total })}</span>
            </p>
            <Progress aria-hidden value={percent} className="h-2 bg-white/20" indicatorClassName="bg-(--accent)" />
            {stage && (
              <section aria-labelledby={`${ids}-card`} aria-live="polite" className="mt-5 hidden wide:block">
                {card({ titleId: `${ids}-card` })}
              </section>
            )}
            {!map.complete && map.total > 0 && (
              <button
                type="button"
                onClick={locate}
                aria-label={t('here')}
                className="absolute right-compact top-0 grid size-11 place-items-center rounded-full border border-white/25 bg-white/5 text-(--accent) min-[366px]:right-gutter wide:static wide:mt-4 wide:inline-flex wide:w-auto wide:gap-2 wide:rounded-md wide:px-4"
              >
                <svg
                  aria-hidden
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  className="size-6"
                >
                  <circle cx="12" cy="12" r="9" />
                  <circle cx="12" cy="12" r="4" />
                </svg>
                <span className="sr-only wide:not-sr-only wide:text-sm wide:font-bold">{t('here')}</span>
              </button>
            )}
          </div>
        </div>
        <div className="mx-auto w-full max-w-column flex-1 px-compact pb-6 pt-4 min-[366px]:px-gutter wide:col-start-2 wide:row-span-2 wide:row-start-2 wide:min-h-0 wide:max-w-none wide:overflow-y-auto wide:px-0 wide:py-10 wide:[mask-image:linear-gradient(transparent,#000_6%,#000_94%,transparent)] wide:[scrollbar-width:none]">
          <MapPath
            list={list}
            flying={flying}
            points={points}
            map={map}
            theme={theme}
            selected={selected}
            traveling={traveling}
            originAt={originAt}
            onChoose={choose}
          />
        </div>
        <PinnedAction treasureHref={treasureHref} map={map} lessons={links.lessons} quizHref={quizHref} />
      </div>
      <Dialog open={open && !wide} onOpenChange={setOpen}>
        <DialogContent
          // Focus goes back to the landmark's title, also when the picture opened the stage.
          onCloseAutoFocus={(e) => {
            e.preventDefault()
            opener.current?.focus()
          }}
          // The theme's colours are set on <main>; the dialog sits outside it.
          style={sky}
          className="[&_h2]:pr-12"
        >
          <DialogClose
            aria-label={t('close')}
            className="absolute right-3 top-3 z-10 grid size-11 place-items-center rounded-full bg-tile text-xl font-bold text-tile-ink"
          >
            <span aria-hidden>×</span>
          </DialogClose>
          {card({ Title: DialogTitle })}
        </DialogContent>
      </Dialog>
    </main>
  )
}

export function CourseNotFound({ lessonsHref = '/lessons' }: { lessonsHref?: string }) {
  const t = useTranslations('courseMap')
  return (
    <>
      <ScreenHeading title={t('notFoundTitle')} intro={t('notFoundBody')} />
      <Footer>
        <PrimaryAction href={lessonsHref}>{t('allLessons')}</PrimaryAction>
      </Footer>
    </>
  )
}
