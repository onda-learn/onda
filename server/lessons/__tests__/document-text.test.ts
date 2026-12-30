import { describe, expect, it } from 'vitest'
import { documentText, MAX_DOCUMENT_BYTES } from '@/server/lessons/document-text'
import { docx, encryptedPdf, pdf, pdfBomb, zip } from '@/tests/support/documents'

const utf8 = (text: string) => new TextEncoder().encode(text)
const text = async (bytes: Uint8Array, name: string) => documentText(bytes, name)
const refused = (error: string) => ({ success: false, error })

// 32,000 characters. Text beyond the page edge is not read, so the lines are short.
const longPdf = pdf(
  Array.from({ length: 8 }, () => Array.from({ length: 50 }, (_, i) => ['a'.repeat(80), 750 - i * 14] as const)),
)

describe('documentText', () => {
  it('reads a PDF, keeping headings and paragraphs apart', async () => {
    const file = pdf([
      [
        ['Why Wednesday', 700],
        ['The first line', 660],
        ['goes on here.', 646],
        ['A second paragraph.', 610],
      ],
      [['Page two.', 700]],
    ])
    expect(await text(file, 'Background.PDF')).toEqual({
      success: true,
      data: { text: 'Why Wednesday\n\nThe first line\ngoes on here.\n\nA second paragraph.\n\nPage two.' },
    })
  })

  it('reads a DOCX with headings, a Vietnamese paragraph and a line break', async () => {
    const file = docx(['Tiêu đề', 'Thứ Tư là ngày số ba trong tuần.', '', '', 'One\nTwo'])
    expect(await text(file, 'bai.docx')).toEqual({
      success: true,
      data: { text: 'Tiêu đề\n\nThứ Tư là ngày số ba trong tuần.\n\nOne\nTwo' },
    })
  })

  it('reads a DOCX whose main part has another name', async () => {
    expect(await text(docx(['One\nTwo'], 'word/document2.xml'), 'a.docx')).toEqual({
      success: true,
      data: { text: 'One\nTwo' },
    })
  })

  it('answers soon for a DOCX of line breaks that never close', async () => {
    const file = zip({ '[Content_Types].xml': 'wordprocessingml', 'word/document.xml': '<w:br '.repeat(50_000) })
    expect(await documentText(file, 'a.docx', 3000)).toEqual(refused('file_unreadable'))
  })

  it('stops a DOCX that keeps its reader busy, and the server goes on', async () => {
    // Each run looks through every open field.
    const file = docx([
      `</w:t></w:r>${'<w:r><w:fldChar w:fldCharType="begin"/></w:r>'.repeat(40_000)}${'<w:r/>'.repeat(200_000)}<w:r><w:t>`,
    ])
    let ticks = 0
    const timer = setInterval(() => ticks++, 50)
    expect(await documentText(file, 'a.docx', 1500)).toEqual(refused('file_too_large'))
    clearInterval(timer)
    expect(ticks).toBeGreaterThan(10)
  })

  it('reads two files at once, refuses a third, and reads again after them', async () => {
    const file = docx(['Hello'])
    const answers = await Promise.all([text(file, 'a.docx'), text(file, 'b.docx'), text(file, 'c.docx')])
    expect(answers.map((a) => a.success)).toEqual([true, true, false])
    expect(answers[2]).toEqual(refused('unavailable'))
    expect(await text(file, 'a.docx')).toMatchObject({ success: true })
  })

  it('stops a PDF that unpacks past the memory limit', async () => {
    expect(await text(pdfBomb(800 * 1024 * 1024), 'a.pdf')).toEqual(refused('file_too_large'))
  }, 30_000)

  it.each(['a.md', 'a.markdown', 'a.txt'])('reads %s, collapsing blank lines and trimming', async (name) => {
    expect(await text(utf8('﻿\n# Đầu đề\r\n\r\n  \r\n\r\nThân bài\n\n'), name)).toEqual({
      success: true,
      data: { text: '# Đầu đề\n\nThân bài' },
    })
  })

  it.each([
    ['a PDF without text', pdf([[]]), 'a.pdf', 'file_no_text'],
    ['an empty text file', utf8('  \n\n'), 'a.txt', 'file_no_text'],
    ['a DOCX without text', docx(['']), 'a.docx', 'file_no_text'],
    ['a truncated PDF', pdf([[['Hello', 700]]]).subarray(0, 60), 'a.pdf', 'file_unreadable'],
    ['a password-protected PDF', encryptedPdf(), 'a.pdf', 'file_unreadable'],
    ['a password-protected DOCX', Buffer.from('d0cf11e0a1b11ae1', 'hex'), 'a.docx', 'file_unreadable'],
    ['a zip that is no DOCX', zip({ 'a.xml': '<a/>' }), 'a.docx', 'unsupported_file'],
    ['a broken zip', zip({ 'word/document.xml': '<a/>' }).subarray(0, 40), 'a.docx', 'file_unreadable'],
    ['a zip bomb', zip({ 'word/document.xml': Buffer.alloc(64 * 1024 * 1024, ' ') }), 'a.docx', 'file_too_large'],
    [
      'many entries',
      zip(Object.fromEntries(Array.from({ length: 1001 }, (_, i) => [`${i}.xml`, '']))),
      'a.docx',
      'file_too_large',
    ],
    ['too many pages', pdf(Array.from({ length: 201 }, () => [])), 'a.pdf', 'file_too_large'],
    ['an oversize file', new Uint8Array(MAX_DOCUMENT_BYTES + 1).fill(97), 'a.txt', 'file_too_large'],
    ['a text named .pdf', utf8('hello'), 'a.pdf', 'unsupported_file'],
    ['a PDF named .txt', pdf([[['Hello', 700]]]), 'a.txt', 'unsupported_file'],
    ['a DOCX named .md', docx(['Hello']), 'a.md', 'unsupported_file'],
    ['another extension', utf8('hello'), 'a.srt', 'unsupported_file'],
    ['invalid UTF-8', new Uint8Array([0x61, 0xff, 0xfe]), 'a.txt', 'file_unreadable'],
    ['a NUL', utf8('a\0b'), 'a.md', 'file_unreadable'],
    ['30,001 characters', utf8('a'.repeat(30_001)), 'a.txt', 'text_too_long'],
    ['a PDF over 30,000 characters', longPdf, 'a.pdf', 'text_too_long'],
  ] as const)('refuses %s', async (_, bytes, name, error) => {
    expect(await text(bytes, name)).toEqual(refused(error))
  })

  it('takes 30,000 characters and leaves the bytes usable', async () => {
    expect(await text(utf8('a'.repeat(30_000)), 'a.txt')).toMatchObject({ success: true })
    const file = pdf([[['Hello', 700]]])
    await text(file, 'a.pdf')
    expect(file.length).toBeGreaterThan(0)
  })
})
