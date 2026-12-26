import { describe, expect, it } from 'vitest'
import { parseTranscript } from '../parse-transcript.ts'

// Constructed to the shapes the rules name. None of these is text copied from a real video page.
const expected = [
  { start: 0, text: 'Welcome to the lesson. Today we look at open questions.' },
  { start: 6, text: 'An open question starts with what or how.' },
  { start: 3723, text: 'Thanks for watching.' },
]

const webvtt = `WEBVTT
Kind: captions
Language: en

NOTE this note is not speech

6
00:00:06.000 --> 00:00:09.500 align:start position:0%
An open question
<c.colorE5E5E5>starts with</c> <v Host>what or how.</v>

1
00:00:00.000 --> 00:00:05.000
Welcome to the lesson.
Today we look at open questions.

2
00:00:09.500 --> 00:00:11.000

3
01:02:03.000 --> 01:02:05.000
<i>Thanks</i> for watching.
`

const srt = `1
00:00:00,000 --> 00:00:05,000
Welcome to the lesson.
Today we look at open questions.

2
00:00:06,000 --> 00:00:09,500
An open question starts
with what or how.

3
00:00:09,500 --> 00:00:11,000

4
01:02:03,000 --> 01:02:05,000
Thanks for watching.
`

const timeAlone = `0:00
Welcome to the lesson.
Today we look at open questions.
0:06
An open question starts with what or how.

1:02:03
Thanks for watching.
`

const timeInline = `0:00 Welcome to the lesson.
Today we look at open questions.
0:06 An open question starts with what or how.
1:02:03 Thanks for watching.
`

describe('parseTranscript', () => {
  it.each([
    ['WebVTT', webvtt],
    ['SRT', srt],
    ['times alone on a line', timeAlone],
    ['times at the start of a text line', timeInline],
    ['Windows line endings', timeAlone.replaceAll('\n', '\r\n')],
  ])('turns %s into the same passages', (_name, text) => {
    expect(parseTranscript(text)).toEqual({ ok: true, passages: expected })
  })

  it('keeps fractions of a second and merges passages that start together', () => {
    const text = '00:00:01.500 --> 00:00:02.000\nOne\n\n00:00:01.500 --> 00:00:03.000\nTwo\n'
    expect(parseTranscript(text)).toEqual({ ok: true, passages: [{ start: 1.5, text: 'One Two' }] })
  })

  it('reads a passage after text before the first time mark without keeping that text', () => {
    expect(parseTranscript('Transcript\n0:03\nHello')).toEqual({ ok: true, passages: [{ start: 3, text: 'Hello' }] })
  })

  it('keeps a number that is not a cue number as speech', () => {
    expect(parseTranscript('0:01\nThe year\n2024\nwas long')).toEqual({
      ok: true,
      passages: [{ start: 1, text: 'The year 2024 was long' }],
    })
  })

  it('names the error for text with no time mark', () => {
    expect(parseTranscript('Just some words\nwith no times')).toEqual({ ok: false, reason: 'no_time_marks' })
    expect(parseTranscript('')).toEqual({ ok: false, reason: 'no_time_marks' })
  })

  it('names the error when every passage is empty', () => {
    expect(parseTranscript('0:01\n\n0:05\n<i></i>')).toEqual({ ok: false, reason: 'no_text' })
  })

  it('reads a clock time inside a cue as speech', () => {
    const srt = '1\n00:00:05,000 --> 00:00:08,000\n10:30 is when it starts\n\n2\n00:00:08,000 --> 00:00:10,000\n10:30\n'
    expect(parseTranscript(srt)).toEqual({
      ok: true,
      passages: [
        { start: 5, text: '10:30 is when it starts' },
        { start: 8, text: '10:30' },
      ],
    })
  })

  it('does not take an impossible time for a mark', () => {
    expect(parseTranscript('0:75\nHello')).toEqual({ ok: false, reason: 'no_time_marks' })
  })
})

describe('the time that text of a member may cost', () => {
  it.each([
    ['many short lines', 'a\n'.repeat(300_000)],
    ['a long run of <', '<'.repeat(1_000_000)],
  ])(
    'reads %s in linear time',
    (_, text) => {
      const from = performance.now()
      expect(parseTranscript(`0:00\n${text}`).ok).toBe(true)
      expect(performance.now() - from).toBeLessThan(2000)
    },
    60_000,
  )
})
