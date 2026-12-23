import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

// Draws each My Ocean reef scene as one SVG, from the compositions and the single-piece drawings in
// `assets/onda/my-ocean/`. It reproduces the picture `pack.html` draws from the same data, so the two never drift.
const DIR = 'assets/onda/my-ocean'

type Item = [file: string, x: number, y: number, width: number, slot?: number]
type Composition = [name: string, top: string, mid: string, deep: string, seabed: string, items: Item[]]

export type PieceKind = 'rock' | 'coral' | 'plant' | 'detail' | 'fish' | 'friend'

const KINDS: Record<Exclude<PieceKind, 'rock' | 'fish'>, string[]> = {
  coral: [
    'antler',
    'lightning',
    'fingers',
    'blossom',
    'pearls',
    'sunburst',
    'trumpets',
    'chimneys',
    'cups',
    'shelves',
    'rosebud',
    'anemone',
  ],
  plant: ['ribbon', 'eelgrass', 'paddle', 'fern', 'grape', 'flame'],
  detail: ['starfish', 'sun-star', 'scallop', 'clam', 'conch', 'pebbles', 'pearls-small', 'urchin'],
  friend: ['turtle', 'jelly', 'octopus', 'crab', 'ray', 'seahorse'],
}

export function kindOf(file: string): PieceKind {
  if (file.startsWith('rock-')) return 'rock'
  if (file.startsWith('fish-')) return 'fish'
  const found = Object.entries(KINDS).find(([, files]) => files.includes(file))
  if (!found) throw new Error(`Unknown piece: ${file}`)
  return found[0] as PieceKind
}

export function readCompositions(): Composition[] {
  return runInNewContext(`${readFileSync(`${DIR}/compositions.js`, 'utf8')};scenes`) as Composition[]
}

export const slugOf = (name: string) => name.toLowerCase().replaceAll(' ', '-')

const n = (v: number) => +v.toFixed(2)
const squeeze = (s: string) => s.replace(/>\s*\n\s*</g, '><').trim()

let pieces = 0
// A drawing placed as a nested <svg> in the scene. Its ids get a number of their own, so none repeat in the scene.
function art(file: string, box: { x: number; y: number; width: number; height: number }): string {
  const text = readFileSync(`${DIR}/${file}.svg`, 'utf8')
  const parts = /<svg ([^>]*)>([\s\S]*)<\/svg>/.exec(text)
  if (!parts) throw new Error(`${file}.svg has no svg element`)
  const prefix = `p${++pieces}-`
  let body = squeeze(parts[2]!)
  for (const [, id] of body.matchAll(/ id="([^"]+)"/g)) {
    body = body
      .replaceAll(`id="${id}"`, `id="${prefix}${id}"`)
      .replaceAll(`url(#${id})`, `url(#${prefix}${id})`)
      .replaceAll(`href="#${id}"`, `href="#${prefix}${id}"`)
  }
  const attrs = parts[1]!.replace(/xmlns="[^"]*"\s*/, '').trim()
  return `<svg x="${n(box.x)}" y="${n(box.y)}" width="${n(box.width)}" height="${n(box.height)}" ${attrs}>${body}</svg>`
}

// The still pieces. Creatures are not drawn here: each creature spot is a comment the app fills with the day's visitor.
function piece([file, x, y, width, slot]: Item): string {
  const kind = kindOf(file)
  const w = Math.abs(width)
  const shadow =
    y >= 310
      ? `<ellipse cx="${x}" cy="${n(y - w * 0.05)}" rx="${n(w * 0.43)}" ry="${n(w * 0.07)}" fill="#422265" opacity=".17"/>`
      : ''
  const drawing = `<g transform="translate(${x} ${y}) scale(${Math.sign(width)} 1)">${art(file, { x: -w / 2, y: -w, width: w, height: w })}</g>`
  const id = `data-kind="${kind}" data-piece="${file}"`
  if (kind === 'rock' || slot === undefined) return `<g ${id}>${shadow}${drawing}</g>`
  const move = `<g data-move style="transform-origin:${x}px ${y}px">${shadow}${drawing}</g>`
  // The slot number also staggers each piece's motion.
  return `<g data-slot="${slot}" ${id} data-anchor="${x} ${y}" style="transform-origin:${x}px ${y}px;--s:${slot}">${move}</g>`
}

// Creatures (fish and sea friends) are drawn by the app: each day's visitors take the creature spots. A spot keeps its place
// and its slot. A `floor` spot (crab, octopus) takes a floor creature, a `large` one (turtle, ray) a large swimmer and a
// `small` one a small swimmer.
export type SpotClass = 'floor' | 'large' | 'small'
const isCreature = (file: string) => ['fish', 'friend'].includes(kindOf(file))
const classOf = (file: string): SpotClass =>
  file === 'crab' || file === 'octopus' ? 'floor' : file === 'turtle' || file === 'ray' ? 'large' : 'small'
const heightOf = (file: string, w: number) => (kindOf(file) === 'fish' ? (w * 7) / 12 : w)
// A swimmer's spot is the centre of the drawing; a floor spot is its bottom. `s` staggers the motion: a fixed spot takes a number above any slot.
type Spot = { x: number; y: number; cls: SpotClass; slot: number | null; s: number }

function spotOf([file, x, y, width, slot]: Item, fixed: number): Spot {
  const cls = classOf(file)
  return {
    x,
    y: cls === 'floor' ? y : Math.round(y - heightOf(file, Math.abs(width)) / 2),
    cls,
    slot: slot ?? null,
    s: slot ?? 30 + fixed,
  }
}

const median = (values: number[]) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)]!

// Every creature of the pack, drawn once, at the width the pack draws it most often (the median). `swim` is how far it goes each way.
function creatureLibrary(items: Item[]) {
  const files = [...new Set(items.map((it) => it[0]).filter(isCreature))].sort()
  return Object.fromEntries(
    files.map((file) => {
      const w = median(items.filter((it) => it[0] === file).map((it) => Math.abs(it[3])))
      const parts = /<svg ([^>]*)>([\s\S]*)<\/svg>/.exec(readFileSync(`${DIR}/${file}.svg`, 'utf8'))
      if (!parts) throw new Error(`${file}.svg has no svg element`)
      const swim = file.startsWith('fish-')
        ? Math.round(30 + w * 0.5)
        : file === 'turtle' || file === 'ray'
          ? Math.round(w * 0.45)
          : 0
      return [
        file,
        {
          kind: kindOf(file),
          cls: classOf(file),
          w,
          h: Math.round(heightOf(file, w)),
          swim,
          attrs: parts[1]!.replace(/xmlns="[^"]*"\s*/, '').trim(),
          body: squeeze(parts[2]!),
        },
      ]
    }),
  )
}

type Scene = { name: string; slots: number; spots: Spot[]; svg: string }

function scene(c: Composition, i: number): Scene {
  const [name, top, mid, deep, seabed, items] = c
  const slug = slugOf(name)
  const repeat = (count: number, draw: (j: number) => string) =>
    Array.from({ length: count }, (_, j) => draw(j)).join('')
  const slots = items.filter((it) => it[4] !== undefined).length
  const spots: Spot[] = []
  const reef = items
    .map((it) =>
      isCreature(it[0])
        ? `<!--spot:${spots.push(spotOf(it, spots.filter((p) => p.slot === null).length + 1)) - 1}-->`
        : piece(it),
    )
    .join('\n')
  const rays = [94, 166, 230, 360, 394, 611, 704]
    .map((x, j) => `<rect x="${x}" width="${[57, 12, 29, 13, 89, 62, 26][j]}" height="318"/>`)
    .join('')
  const bubbles = repeat(3, (j) =>
    repeat(
      4,
      (k) =>
        `<g><circle cx="${n(81 + j * 220 + 13 * Math.sin(k * 2 + i))}" cy="${85 + j * 61 - k * 19}" r="${[7, 3, 5, 2][k]}"/></g>`,
    ),
  )
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400">`,
    `<defs><linearGradient id="sea-${slug}" x2="0" y2="1"><stop stop-color="#${top}"/><stop offset=".5" stop-color="#${mid}"/><stop offset="1" stop-color="#${deep}"/></linearGradient>` +
      `<linearGradient id="light-${slug}" x2="0" y2="1"><stop stop-color="white" stop-opacity=".24"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient></defs>`,
    `<g data-layer="sea"><rect width="640" height="400" fill="url(#sea-${slug})"/></g>`,
    `<g data-layer="rays"><g transform="skewX(-24)" fill="url(#light-${slug})">${rays}</g></g>`,
    `<g data-layer="distance"><g fill="#${deep}" opacity=".32">${repeat(15, (j) => `<ellipse cx="${j * 47}" cy="350" rx="62" ry="${64 + ((j * 79) % 107)}"/>`)}</g></g>`,
    `<g data-layer="particles"><g fill="white" opacity=".45">${repeat(55, (j) => `<circle cx="${(j * 163 + i * 57) % 640}" cy="${(j * 103) % 280}" r="${1 + (j % 3) * 0.5}"/>`)}</g></g>`,
    `<g data-layer="island">${art(`sand-${seabed}`, { x: 0, y: 240, width: 640, height: 160 })}</g>`,
    `<g data-layer="reef">\n${reef}\n</g>`,
    `<g data-layer="bubbles" stroke="white" fill="white" fill-opacity=".15" stroke-opacity=".7" stroke-width="2">${bubbles}</g>`,
    `</svg>`,
  ].join('\n')
  return { name: slug, slots, spots, svg }
}

// The scenes in the order a learner fills them, each with its slot count and its SVG.
export function renderScenes(): Scene[] {
  pieces = 0
  return readCompositions().map(scene)
}

// The module the app imports.
export function renderSceneModule(): string {
  const scenes = renderScenes()
  return [
    '// Generated by `npm run build:scenes` from assets/onda/my-ocean/compositions.js and the pieces beside it. Do not edit.',
    `export const SCENE_NAMES = ${JSON.stringify(scenes.map((s) => s.name))} as const`,
    `export const SCENE_SLOTS = ${JSON.stringify(Object.fromEntries(scenes.map((s) => [s.name, s.slots])))} as const`,
    `export const SCENE_SPOTS = ${JSON.stringify(Object.fromEntries(scenes.map((s) => [s.name, s.spots])))} as const`,
    `export const CREATURES = ${JSON.stringify(creatureLibrary(readCompositions().flatMap((c) => c[5])))} as const`,
    `export const SCENE_SVG = {\n${scenes.map((s) => `  '${s.name}': ${JSON.stringify(s.svg)},`).join('\n')}\n} as const`,
    '',
  ].join('\n')
}
