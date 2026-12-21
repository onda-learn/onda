import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { ScrollToHere } from '@/features/learning/components/scroll-to-here'
import type { CourseMap, MapLecture, Stop } from '@/features/learning/services/build-course-map'
import type { Theme } from '@/features/learning/services/course-reads'
import { Footer, PrimaryAction, QuietAction } from '@/features/shared/components/actions'
import { ScreenHeading } from '@/features/shared/components/screen-heading'
import { StateNotice } from '@/features/shared/components/state-notice'

// The theme changes artwork only. Landmarks repeat when a course has more lectures than the theme has (E05-REQ-04.2).
// Full class strings, so Tailwind finds them. `--accent` colors the path and the finished stops.
const THEMES: Record<Theme, { sky: string; landmarks: string[]; marker: string }> = {
  space: { sky: 'bg-[#101537] [--sky:#101537] [--accent:#63f0d2]', landmarks: ['luna', 'aqua', 'nova', 'solis', 'vega'], marker: 'rocket' },
  islands: { sky: 'bg-[#0b4a6e] [--sky:#0b4a6e] [--accent:#79f3ed]', landmarks: ['palm', 'falls', 'beacon'], marker: 'boat' },
  mountains: { sky: 'bg-[#2b2f63] [--sky:#2b2f63] [--accent:#ffd38a]', landmarks: ['camp', 'lodge', 'summit'], marker: 'pack' },
}

// The path winds across these horizontal positions (percent of the width), in course order.
const WINDING = [30, 68, 76, 36, 24, 62]
const LECTURE_ROW = 176
const STOP_ROW = 96

type Point = { kind: 'lecture'; lecture: MapLecture; index: number } | { kind: 'stop'; stop: Stop }

const toPoints = (lectures: MapLecture[]): Point[] =>
  lectures.flatMap((lecture, index): Point[] => [{ kind: 'lecture', lecture, index }, ...lecture.stops.map((stop): Point => ({ kind: 'stop', stop }))])

const rowHeight = (p: Point) => (p.kind === 'lecture' ? LECTURE_ROW : STOP_ROW)
// A landmark keeps off the edges so its label fits.
const xOf = (p: Point, n: number) => (p.kind === 'lecture' ? Math.min(64, Math.max(36, WINDING[n % WINDING.length]!)) : WINDING[n % WINDING.length]!)

// One curve from this point to the next, drawn behind the points.
function Segment({ from, to, height, reached }: { from: number; to: number; height: number; reached: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute left-0 top-1/2 w-full overflow-visible" style={{ height }}>
      <path
        d={`M${from} 0C${from} 50 ${to} 50 ${to} 100`}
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

function Landmark({ lecture, art }: { lecture: MapLecture; art: string }) {
  const t = useTranslations('courseMap')
  const state = { completed: t('lectureCompleted'), current: t('lectureCurrent'), upcoming: t('lectureUpcoming') }[lecture.state]
  return (
    <div className="flex flex-col items-center">
      <Image src={art} alt="" width={80} height={80} unoptimized className={lecture.state === 'upcoming' ? 'opacity-70' : ''} />
      <div className="mt-1 w-36 rounded-md bg-(--sky) px-1 py-0.5 text-center">
        <h2 className="text-support font-extrabold leading-tight text-white">{lecture.title}</h2>
        <p className="text-label font-bold uppercase tracking-[1.35px] text-(--accent)">{state}</p>
      </div>
    </div>
  )
}

const CIRCLE = {
  done: 'size-12 bg-(--accent) text-[#101537]',
  current: 'size-16 border-4 border-(--accent) bg-[#101537] text-white',
  upcoming: 'size-12 border-2 border-white/45 bg-white/15 text-white',
}

// The whole stop is one link: it names the lesson and its state in text, not by color alone (E05-REQ-05.1).
function StopLink({ stop, x, marker }: { stop: Stop; x: number; marker: string }) {
  const t = useTranslations('courseMap')
  const state = { done: t('stopDone'), current: t('stopCurrent'), upcoming: t('stopUpcoming') }[stop.state]
  const toLeft = x > 50
  return (
    <a
      href={stop.href}
      className={`absolute top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-action font-extrabold ${CIRCLE[stop.state]}`}
      style={{ left: `${x}%` }}
    >
      <span aria-hidden>{stop.state === 'done' ? '✓' : stop.number}</span>
      <span className={`absolute top-1/2 w-max max-w-[8.5rem] -translate-y-1/2 rounded-md bg-(--sky) px-2 py-1 ${toLeft ? 'right-full mr-2 text-right' : 'left-full ml-2'}`}>
        <span className="block text-label font-bold uppercase tracking-[1.35px] text-(--accent)">{state}</span>
        <span className="block text-support font-bold leading-tight text-white">{stop.title}</span>
      </span>
      {stop.state === 'current' && <Image src={`/journey/${marker}`} alt="" width={52} height={52} unoptimized className="absolute -top-10 left-1/2 -translate-x-1/2" />}
    </a>
  )
}

export type CourseMapViewProps = { title: string; description: string | null; theme: Theme; map: CourseMap }

// Course order is the reading and keyboard order. No stop is locked (INV-2).
export function CourseMapView({ title, description, theme, map }: CourseMapViewProps) {
  const t = useTranslations('courseMap')
  const { sky, landmarks, marker } = THEMES[theme]
  const points = toPoints(map.lectures)
  const hereAt = points.findIndex((p) => p.kind === 'stop' && p.stop.state === 'current')

  return (
    <>
      <ScreenHeading tag={t('mapLabel')} title={title} intro={description ?? undefined} />
      <p className="mb-3 text-support font-bold text-muted">{t('progress', { done: map.done, total: map.total })}</p>
      <div className={`overflow-hidden rounded-xl px-2 py-4 ${sky}`}>
        <ol role="list" aria-label={t('mapLabel')}>
          {points.map((p, n) => {
            const next = points[n + 1]
            // The path is lit up to the current stop, or to the end when the course is done.
            const reached = map.complete || n < hereAt
            return (
              <li key={p.kind === 'lecture' ? p.lecture.id : p.stop.lessonId} className="relative" style={{ height: rowHeight(p) }}>
                {next && <Segment from={xOf(p, n)} to={xOf(next, n + 1)} height={(rowHeight(p) + rowHeight(next)) / 2} reached={reached} />}
                {p.kind === 'lecture' ? (
                  <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ left: `${xOf(p, n)}%` }}>
                    <Landmark lecture={p.lecture} art={`/journey/${theme}/${landmarks[p.index % landmarks.length]}.svg`} />
                  </div>
                ) : (
                  <>
                    <StopLink stop={p.stop} x={xOf(p, n)} marker={`${theme}/${marker}.svg`} />
                    {p.stop.state === 'current' && p.stop.number > 1 && <ScrollToHere />}
                  </>
                )}
              </li>
            )
          })}
        </ol>
      </div>
      <Footer pinned>
        {map.current ? (
          <div className="rounded-lg border-2 border-line bg-hint p-3">
            <p className="text-label font-extrabold uppercase tracking-[1.35px] text-primary">{t('position', { current: map.current.number, total: map.total })}</p>
            <p className="mb-2 mt-0.5 text-action font-bold leading-snug">{map.current.title}</p>
            <PrimaryAction href={map.current.href}>{t('continue')}</PrimaryAction>
          </div>
        ) : (
          <>
            {map.complete && <StateNotice tone="success" title={t('completeTitle')}>{t('completeBody')}</StateNotice>}
            <QuietAction href="/lessons">{t('allLessons')}</QuietAction>
          </>
        )}
      </Footer>
    </>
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
