import type { Theme } from '@/features/learning/theme'

// The sky of the themes that are not space. `stops` run from the top of the page to the bottom (the course climbs, so the top is far away).
// `still` repeats on the sky; `drift` repeats on its own layer and slides by one tile, so it loops without a seam.
// Both are drawn in assets/onda/journey/<theme>/ and copied to public/journey/<theme>/.
type Tile = { file: string; size: [number, number] }
export type Backdrop = { stops: [number, string][]; still: Tile; drift: Tile }

export const BACKDROPS: Partial<Record<Theme, Backdrop>> = {
  islands: {
    stops: [
      [0, '#05526a'],
      [0.5, '#044a62'],
      [1, '#04395a'],
    ],
    still: { file: 'waves.svg', size: [520, 680] },
    drift: { file: 'glints.svg', size: [400, 560] },
  },
  mountains: {
    stops: [
      [0, '#634694'],
      [0.35, '#52448f'],
      [0.7, '#373370'],
      [1, '#1b2f48'],
    ],
    still: { file: 'ridges.svg', size: [480, 720] },
    drift: { file: 'mist.svg', size: [600, 480] },
  },
}

export const gradient = (stops: Backdrop['stops']) =>
  `linear-gradient(180deg,${stops.map(([at, color]) => `${color} ${at * 100}%`).join(',')})`
