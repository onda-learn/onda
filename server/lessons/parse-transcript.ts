export type Passage = { start: number; text: string }
export type TranscriptResult = { ok: true; passages: Passage[] } | { ok: false; reason: 'no_time_marks' | 'no_text' }

const TIME = String.raw`(?:(\d+):)?(\d{1,2}):(\d{2})(?:[.,](\d{1,3}))?`
const alone = new RegExp(`^${TIME}$`)
const cue = new RegExp(`^${TIME}\\s+-->\\s`)
const inline = /^(?:(\d+):)?(\d{1,2}):(\d{2})\s+(\S.*)$/

// Seconds for the captured parts of a time, or null for an impossible one such as 0:75.
function seconds(h?: string, m?: string, s?: string, ms?: string): number | null {
  if (Number(s) > 59 || (h !== undefined && Number(m) > 59)) return null
  return Number(h ?? 0) * 3600 + Number(m) * 60 + Number(s) + Number(`0.${ms ?? 0}`)
}

const clean = (line: string) =>
  line
    // `[^<>]`, not `[^>]`: a long run of `<` must not be rescanned from each one.
    .replace(/<[^<>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .trim()

// Turns WebVTT, SRT, or a transcript copied from a video page into passages in time order.
// Text before the first time mark is dropped. Passages that start together are joined.
export function parseTranscript(input: string): TranscriptResult {
  const lines = input
    .replace(/^\uFEFF/, '')
    .split(/\r\n|\r|\n/)
    .map((l) => l.trim())
  const found: { start: number; lines: string[] }[] = []
  let open: (typeof found)[number] | null = null
  let inCue = false
  // Built once: a search from each line would be quadratic.
  const nextFull: string[] = []
  for (let i = lines.length - 2; i >= 0; i--) nextFull[i] = lines[i + 1] || nextFull[i + 1]!

  lines.forEach((line, i) => {
    if (line === '') {
      if (inCue) open = null
      return
    }
    const c = cue.exec(line)
    // A cue file marks each time with an arrow, so any other time in it is speech.
    const a = inCue ? null : alone.exec(line)
    const t = inCue ? null : inline.exec(line)
    const start = c
      ? seconds(c[1], c[2], c[3], c[4])
      : a
        ? seconds(a[1], a[2], a[3], a[4])
        : t
          ? seconds(t[1], t[2], t[3])
          : null
    if (start !== null) {
      open = { start, lines: !c && !a && t ? [clean(t[4]!)] : [] }
      inCue = c !== null
      found.push(open)
      return
    }
    // A bare number before a cue's time line is the cue number, not speech.
    const next = nextFull[i]
    if (/^\d+$/.test(line) && next !== undefined && cue.test(next)) {
      open = null
      return
    }
    open?.lines.push(clean(line))
  })

  if (found.length === 0) return { ok: false, reason: 'no_time_marks' }
  const passages: Passage[] = []
  for (const f of [...found].sort((x, y) => x.start - y.start)) {
    const text = f.lines.join(' ').replace(/\s+/g, ' ').trim()
    if (!text) continue
    const last = passages.at(-1)
    if (last && last.start === f.start) last.text += ` ${text}`
    else passages.push({ start: f.start, text })
  }
  return passages.length > 0 ? { ok: true, passages } : { ok: false, reason: 'no_text' }
}
