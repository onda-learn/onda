import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

describe('the lesson tools', () => {
  it('never name the answer key table, so no tool can read which choice is correct (E04-REQ-72)', () => {
    const source = readFileSync('server/agents/tools.ts', 'utf8')
    expect(source).not.toMatch(/quiz_question_keys|correct_choice|explanations/)
  })
})
