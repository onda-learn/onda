import { describe, expect, it } from 'vitest'
import { buildPassages, type LessonText } from '../build-passages.ts'
import type { Slide } from '../lesson-content.ts'

const word = (n: number) => `w${'x'.repeat(n)}`
const sentence = (chars: number) =>
  Array.from({ length: Math.ceil(chars / 10) }, () => 'abcdefghi')
    .join(' ')
    .slice(0, chars)

const lesson: LessonText = {
  title: 'Open questions',
  goal: 'Ask questions that start a conversation.',
  videos: [
    {
      activityId: 'v1',
      transcript: [
        { start: 0, text: 'Welcome to the lesson.' },
        { start: 6, text: 'An open question starts with what or how.' },
        { start: 90, text: sentence(590) },
        { start: 120, text: 'Last words.' },
      ],
    },
    { activityId: 'v-none', transcript: null },
    { activityId: 'v2', transcript: [{ start: 3, text: 'Second video speaks.' }] },
  ],
}

describe('buildPassages', () => {
  const pieces = buildPassages(lesson)

  it('starts with one summary piece holding the title and the goal', () => {
    expect(pieces[0]).toMatchObject({ kind: 'summary', activityId: null, startSeconds: null, position: 1 })
    expect(pieces[0]!.text).toBe('Open questions\nAsk questions that start a conversation.')
    expect(pieces.filter((p) => p.kind === 'summary')).toHaveLength(1)
  })

  it('joins consecutive passages up to about 600 characters and keeps the first start', () => {
    const t = pieces.filter((p) => p.activityId === 'v1')
    expect(t.map((p) => p.startSeconds)).toEqual([0, 90, 120])
    expect(t[0]!.text).toBe('Welcome to the lesson. An open question starts with what or how.')
    expect(t.every((p) => p.text.length <= 600)).toBe(true)
  })

  it('numbers positions from 1 without gaps and skips a video without a transcript', () => {
    expect(pieces.map((p) => p.position)).toEqual(pieces.map((_, i) => i + 1))
    expect(pieces.some((p) => p.activityId === 'v-none')).toBe(false)
    expect(pieces.at(-1)).toMatchObject({ activityId: 'v2', startSeconds: 3 })
  })

  it('never joins passages of two videos', () => {
    expect(pieces.filter((p) => p.activityId === 'v2')).toHaveLength(1)
  })

  it('splits one over-long passage at word breaks, every part keeping its start, and never exceeds 2,000 characters', () => {
    const long = Array.from({ length: 400 }, (_, i) => word(i % 7)).join(' ')
    const out = buildPassages({
      title: 't',
      goal: 'g',
      videos: [{ activityId: 'v', transcript: [{ start: 12, text: long }] }],
    }).filter((p) => p.kind === 'transcript')
    expect(out.length).toBeGreaterThan(1)
    expect(out.every((p) => p.text.length <= 600 && p.startSeconds === 12)).toBe(true)
    expect(out.map((p) => p.text).join(' ')).toBe(long)
  })

  it('cuts a passage with no spaces at the limit', () => {
    const out = buildPassages({
      title: 't',
      goal: 'g',
      videos: [{ activityId: 'v', transcript: [{ start: 0, text: 'a'.repeat(1300) }] }],
    }).filter((p) => p.kind === 'transcript')
    expect(out.map((p) => p.text.length)).toEqual([600, 600, 100])
  })

  it('makes one slide piece for each slide, with its text, its activity and no start', () => {
    const id = crypto.randomUUID()
    const slides: Slide[] = [
      { id, layout: 'title', title: 'Open questions', subtitle: 'Ask, then listen' },
      { id, layout: 'points', title: 'Why', points: ['They invite a story', 'They show what matters'] },
      { id, layout: 'quote', quote: 'Ask first.', attribution: 'Lan' },
      {
        id,
        layout: 'comparison',
        left: { label: 'Closed', points: ['Yes or no'] },
        right: { label: 'Open', points: ['A story'] },
      },
      { id, layout: 'steps', title: 'Try it', steps: ['Pick a topic', 'Ask what'] },
    ]
    const out = buildPassages({ title: 't', goal: 'g', videos: [], slides: [{ activityId: 's1', slides }] })
    const made = out.filter((p) => p.kind === 'slide')
    expect(made).toHaveLength(5)
    expect(made.every((p) => p.activityId === 's1' && p.startSeconds === null)).toBe(true)
    expect(made[0]!.text).toBe('Open questions\nAsk, then listen')
    expect(made[1]!.text).toBe('Why\nThey invite a story\nThey show what matters')
    expect(made[3]!.text).toBe('Closed\nYes or no\nOpen\nA story')
    expect(out.map((p) => p.position)).toEqual(out.map((_, i) => i + 1))
  })

  it('holds nothing but the title, the goal and transcript words when a lesson has no slides or references', () => {
    const all = pieces.map((p) => p.text).join('\n')
    expect(all).not.toMatch(/explanation|answer|key|choice|note/i)
    expect(Object.keys(lesson)).toEqual(['title', 'goal', 'videos'])
  })

  it('puts the references last, in order, each piece opening with its title and within 2,000 characters', () => {
    const long = sentence(1500)
    const lines = Array.from({ length: 100 }, (_, i) => `line-${i}`).join('\n')
    const title = 't'.repeat(120)
    const out = buildPassages({
      ...lesson,
      slides: [{ activityId: 's1', slides: [{ id: 'x', layout: 'quote', quote: 'Ask first.' }] }],
      references: [
        { title, text: long },
        { title: 'Second', text: lines },
        { title: 'Blank', text: '  \n ' },
      ],
    })
    const made = out.filter((p) => p.kind === 'reference')
    expect(out.slice(-made.length)).toEqual(made)
    expect(made.every((p) => p.activityId === null && p.startSeconds === null && p.text.length <= 2000)).toBe(true)
    expect(out.map((p) => p.position)).toEqual(out.map((_, i) => i + 1))
    const body = (name: string) =>
      made.filter((p) => p.text.startsWith(`${name}\n`)).map((p) => p.text.slice(name.length + 1))
    expect(body(title).join(' ')).toBe(long)
    // A text of lines only is cut at a line break, never inside a word.
    expect(body('Second').join('\n')).toBe(lines)
    expect(body('Blank')).toEqual([])
    expect(made.findIndex((p) => p.text.startsWith('Second'))).toBe(body(title).length)
  })
})
