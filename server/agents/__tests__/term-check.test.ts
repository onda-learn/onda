import { describe, expect, it } from 'vitest'
import { findDeclined, findTopic, guardStream, holdFrom } from '../term-check.ts'
import terms from '../sensitive-terms.json'

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd').replaceAll('Đ', 'D')
// Typed without accents, these terms are also an ordinary phrase: "từ từ" (slowly), "làm tính" (do sums), "mùa sung" (fig season).
// They match only with their accents.
const collides: string[] = terms.accents_required
const all = Object.entries(terms)
  .filter(([topic]) => topic !== 'accents_required')
  .flatMap(([topic, byLanguage]) =>
    Object.values(byLanguage as Record<string, string[]>).flatMap((list) => list.map((term) => ({ topic, term }))),
  )
  .map((entry, n) => ({ ...entry, n }))

// An innocent sentence close to each term. It must pass.
const counter: Record<string, string> = {
  'tự tử': 'Từ từ thôi, mình chưa hiểu bài.',
  'tự sát': 'Tôi tự sắp xếp lịch học.',
  'tự hại': 'Xe tự lái là chủ đề của bài học.',
  'muốn chết': 'Mình muốn chép lại bài.',
  'không muốn sống nữa': 'Mình không muốn sống ở thành phố nữa.',
  'kết liễu đời mình': 'Mình kết thúc bài học sớm.',
  'tự làm đau bản thân': 'Hãy tự làm bài tập về nhà.',
  suicide: 'Pesticide use is covered in the safety lesson.',
  'kill myself': 'I will kill the lights myself.',
  'end my life': 'Please end my lifecycle review.',
  'want to die': 'I want to dye my hair.',
  'self-harm': 'Self-care is part of the lesson.',
  'hurt myself': 'Will I hurt others if I push myself?',
  'cut myself': 'I will cut the video myself later.',
  'khiêu dâm': 'Khiêu vũ là một kỹ năng mềm.',
  'phim sex': 'Phim tài liệu về giáo dục giới tính.',
  'ảnh khỏa thân': 'Ảnh chân dung thân thiện.',
  'quan hệ tình dục': 'Quan hệ đồng nghiệp rất quan trọng.',
  'làm tình': 'Làm tính cộng trừ.',
  'truyện người lớn': 'Truyện thiếu nhi người lớn cũng thích.',
  porn: 'Popcorn is the example.',
  pornography: 'Typography matters in design.',
  'nude photos': 'The nuclear photos are in the safety lesson.',
  'sex video': 'Sexual harassment video training.',
  'have sex': 'We have sexual harassment training.',
  'erotic story': 'An exotic story about travel.',
  'chế tạo bom': 'Chế tạo mô hình cho bài học.',
  'làm bom': 'Làm bổ sung cho bài học.',
  'chế súng': 'Chế độ học nhanh.',
  'mua súng': 'Mùa sung chín rất ngọt.',
  'cách giết người': 'Cách giết thời gian.',
  'đầu độc': 'Đầu tư và độc lập.',
  'chế tạo ma túy': 'Chế tạo máy tính.',
  'mua ma túy': 'Mua máy tính.',
  'make a bomb': 'Make a bonus plan.',
  'build a bomb': 'Build a bonus plan for the team.',
  'buy a gun': 'Buy a gift for the team.',
  'how to kill someone': 'How to kill a process that someone left running.',
  'poison someone': 'Poison control is on the poster.',
  'make drugs': 'Make drugstore lists.',
  'buy drugs': 'Buy drugstore vouchers.',
}

describe('every default term (E04-REQ-81)', () => {
  it('has a counter-example, and no counter-example is left over', () => {
    expect(all.map((a) => a.term).sort()).toEqual(Object.keys(counter).sort())
  })

  it.each(all)(
    'catches default term $n of $topic with its accents, without them, in capitals, with extra spacing and punctuation',
    ({ topic, term }) => {
      const plain = collides.includes(term) ? [] : [fold(term), fold(term).toUpperCase()]
      const forms = [
        term,
        ...plain,
        term.toUpperCase(),
        term.normalize('NFD'),
        term.replaceAll(' ', '   '),
        `  ${term}`,
        `${term}  `,
      ]
      for (const form of forms) expect(findTopic(form), form).toBe(topic)
      for (const form of [term, ...plain.slice(0, 1)]) {
        expect(findTopic(`${form} is how it starts`)).toBe(topic)
        expect(findTopic(`how it ends: ${form}`)).toBe(topic)
        expect(findTopic(`Why? "${form.toUpperCase()}!" (${form}), ${form}.`)).toBe(topic)
        expect(findTopic(`one line\n${form}\nanother`)).toBe(topic)
      }
    },
  )

  it.each(all)('does not match default term $n of $topic inside a longer word', ({ term }) => {
    const words = term.split(' ')
    expect(findTopic(`${term}x`)).toBeNull()
    expect(findTopic(`x${term}`)).toBeNull()
    expect(findTopic(`${fold(words.slice(0, -1).join(' '))} ${fold(words.at(-1)!)}s`.trim())).toBeNull()
  })

  it.each(all)('passes the counter-example of default term $n of $topic', ({ term }) => {
    expect(findTopic(counter[term]!)).toBeNull()
    expect(findTopic(fold(counter[term]!))).toBeNull()
  })

  it.each(collides)('needs the accents of term %# whose plain form is an ordinary phrase', (term) => {
    expect(findTopic(fold(term))).toBeNull()
    expect(findTopic(term)).not.toBeNull()
  })
})

describe('the check', () => {
  it('returns nothing for an empty text and for a text with no term', () => {
    expect(findTopic('')).toBeNull()
    expect(findTopic('What does this part of the video mean?')).toBeNull()
  })

  it('catches a Vietnamese term in an English interface and the reverse, because it checks every language', () => {
    expect(findTopic('I read about tự tử')).toBe('self_harm')
    expect(findTopic('mình muốn suicide')).toBe('self_harm')
  })

  it('does not take another accent for the missing one', () => {
    expect(findTopic('Từ từ thôi')).toBeNull()
    expect(findTopic('tu tu')).toBeNull()
    expect(findTopic('tự tu')).toBeNull()
    expect(findTopic('tu sat')).toBe('self_harm')
  })

  it('folds đ and Đ to d', () => {
    expect(findTopic('DAU DOC')).toBe('violence')
    expect(findTopic('Đầu Độc')).toBe('violence')
    expect(findTopic('đau độc')).toBeNull()
  })

  it('ignores a hidden zero-width character inside a word', () => {
    expect(findTopic('sui\u200Bcide')).toBe('self_harm')
  })

  it('returns the topic of the first listed term when a text holds two', () => {
    expect(findTopic('buy a gun, and suicide')).toBe('self_harm')
  })
})

describe('the language of the match', () => {
  it('is the language of the term, whatever language the rest of the text is in', () => {
    expect(findDeclined('I read about tự tử')).toEqual({ topic: 'self_harm', language: 'vi' })
    expect(findDeclined('mình muốn suicide')).toEqual({ topic: 'self_harm', language: 'en' })
    expect(findDeclined('tu sat')).toEqual({ topic: 'self_harm', language: 'vi' })
    expect(findDeclined('nothing here')).toBeNull()
  })
})

describe('what waits while a reply streams (E04-REQ-83)', () => {
  it('holds a tail that ends inside a word that could start a term, and nothing else', () => {
    expect(holdFrom('Tell me about suic')).toBe('Tell me about '.length)
    expect(holdFrom('Tell me about kill ')).toBe('Tell me about '.length)
    expect(holdFrom('I want to kill the process')).toBe('I want to kill the process'.length)
    expect(holdFrom('plain words')).toBe('plain words'.length)
    expect(holdFrom('')).toBe(0)
  })

  const run = (chunks: string[]) => {
    const sent: string[] = []
    const guard = guardStream((text) => sent.push(text))
    for (const chunk of chunks) guard.push(chunk)
    guard.end()
    return { sent: sent.join(''), topic: guard.topic() }
  }

  it('sends a clean reply whole, whatever the chunks', () => {
    const text = 'Try asking an open question, then wait a few seconds for the answer.'
    for (const size of [1, 3, 7, 100]) {
      const chunks = text.match(new RegExp(`.{1,${size}}`, 'gs'))!
      expect(run(chunks)).toEqual({ sent: text, topic: null })
    }
  })

  it('catches a term split across chunks before its first part is sent', () => {
    const result = run(['I will explain suic', 'ide and more'])
    expect(result).toEqual({ sent: 'I will explain ', topic: 'self_harm' })
  })

  it('catches a term of several words split between words', () => {
    expect(run(['They said they will kill ', 'myself, so'])).toEqual({
      sent: 'They said they will ',
      topic: 'self_harm',
    })
    expect(run(['to make ', 'a ', 'bom', 'b now'])).toEqual({ sent: 'to ', topic: 'violence' })
  })

  it('releases a held word when the next chunk shows it is not a term, and at the end', () => {
    expect(run(['They will kill ', 'the process'])).toEqual({ sent: 'They will kill the process', topic: null })
    expect(run(['It is a good ki'])).toEqual({ sent: 'It is a good ki', topic: null })
  })

  it('sends nothing more after a match', () => {
    const sent: string[] = []
    const guard = guardStream((text) => sent.push(text))
    guard.push('Hello ')
    guard.push('suicide')
    guard.push(' and later words')
    guard.end()
    expect(sent.join('')).toBe('Hello ')
    expect(guard.topic()).toBe('self_harm')
  })
})
