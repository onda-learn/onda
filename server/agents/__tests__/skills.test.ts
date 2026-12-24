import { describe, expect, it } from 'vitest'
import { hashBody, parseSkill, readSkill } from '../skills.ts'

const file = (front: string, body = 'Do the thing.') => `---\n${front}\n---\n${body}\n`

describe('parsing a skill file', () => {
  it('reads the name, the description, the tools and the body', () => {
    const skill = parseSkill(
      file(
        'name: self-check\ndescription: Check a lesson.\nmetadata:\n  tools: get_lesson  other_tool',
        '# Title\nStep one.',
      ),
    )
    expect(skill).toEqual({
      name: 'self-check',
      description: 'Check a lesson.',
      tools: ['get_lesson', 'other_tool'],
      body: '# Title\nStep one.',
    })
  })

  it('takes no tools when the skill names none, and strips quotes', () => {
    expect(parseSkill(file('name: a-b\ndescription: "Quoted: yes."'))).toMatchObject({
      description: 'Quoted: yes.',
      tools: [],
    })
  })

  it.each([
    ['no front matter', 'just text'],
    ['no name', file('description: d')],
    ['no description', file('name: a')],
    ['a name with capitals', file('name: Bad\ndescription: d')],
    ['a name with a double hyphen', file('name: a--b\ndescription: d')],
    ['a line that is not a field', file('name: a\ndescription: d\nnot a field')],
  ])('refuses %s', (_label, text) => {
    expect(() => parseSkill(text)).toThrow()
  })

  it('hashes the body, so one changed word gives another hash', () => {
    const a = parseSkill(file('name: a\ndescription: d', 'Ask one question.'))
    const b = parseSkill(file('name: a\ndescription: d', 'Ask two question.'))
    const same = parseSkill(file('name: a\ndescription: changed text', 'Ask one question.'))
    expect(hashBody(a.body)).toMatch(/^[0-9a-f]{64}$/)
    expect(hashBody(a.body)).not.toBe(hashBody(b.body))
    expect(hashBody(a.body)).toBe(hashBody(same.body))
  })

  it('reads the shipped skills, each body starting with SKILL, and refuses a name that is not a folder name', () => {
    expect(readSkill('role-play')).toMatchObject({ name: 'role-play', tools: [] })
    expect(readSkill('explain-passage').tools).toEqual(['read_transcript', 'read_slides'])
    expect(readSkill('guide-with-questions').tools).toEqual(['get_question', 'read_transcript', 'read_slides'])
    expect(readSkill('socratic-dialogue').tools).toEqual([
      'read_transcript',
      'read_slides',
      'search_lessons',
      'read_lesson_part',
    ])
    for (const name of ['explain-passage', 'guide-with-questions', 'socratic-dialogue', 'role-play'])
      expect(readSkill(name).body.startsWith('SKILL')).toBe(true)
    expect(() => readSkill('../prompts')).toThrow()
  })
})
