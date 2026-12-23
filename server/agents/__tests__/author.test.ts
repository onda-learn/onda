import { describe, expect, it } from 'vitest'
import { author, may } from '../definitions.ts'
import { isModelConfigured } from '../gateway.ts'
import { modelTool } from '../tool.ts'
import { toolsOf } from '../tools.ts'

describe('the author agent', () => {
  it('works in the tool class and Mây keeps the dialogue class (ADR-0008)', () => {
    expect(author.modelClass).toBe('tool-heavy')
    expect(may.modelClass).toBe('dialogue')
  })

  // E11-REQ-27
  it('has no tool that shares, publishes, deletes or copies a lesson, and no memory tool', () => {
    const keys = toolsOf(author).map((t) => t.key)
    expect(keys).toEqual(expect.arrayContaining(['read_draft', 'set_lesson_basics', 'set_slides', 'set_quiz']))
    expect(keys.filter((k) => /share|publish|delet|copy|remember|forget/.test(k))).toEqual([])
  })

  it('leaves room for a whole set_slides call', () => {
    expect(author.maxOutputTokens).toBeGreaterThanOrEqual(4096)
  })

  it('needs its own class: only a dialogue model leaves the author without one', () => {
    const env = { ONDA_MODEL_BASE_URL: 'http://x', ONDA_MODEL_DIALOGUE: 'openai-compatible:m' }
    expect(isModelConfigured(env, 'dialogue')).toBe(true)
    expect(isModelConfigured(env, 'tool-heavy')).toBe(false)
    expect(isModelConfigured({ ...env, ONDA_MODEL_TOOL_HEAVY: 'openai-compatible:m' }, 'tool-heavy')).toBe(true)
  })

  it('offers the model five text layouts, an optional slide id and no image', () => {
    const slides = toolsOf(author).find((t) => t.key === 'set_slides')!
    const json = JSON.stringify(modelTool(slides).inputSchema)
    for (const layout of ['title', 'points', 'quote', 'comparison', 'steps']) expect(json).toContain(`"${layout}"`)
    expect(json).not.toContain('"image"')
    expect(json).not.toContain('file_id')
  })
})
