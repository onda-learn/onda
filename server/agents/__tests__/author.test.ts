import { afterEach, describe, expect, it, vi } from 'vitest'
import { author, may } from '../definitions.ts'
import { isModelConfigured } from '../gateway.ts'
import { gatesOf } from '../run.ts'
import { readSkill } from '../skills.ts'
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
    expect(keys).toEqual(
      expect.arrayContaining(['read_draft', 'set_lesson_basics', 'set_slides', 'set_slide', 'set_quiz']),
    )
    expect(keys.filter((k) => /share|publish|delet|copy|remember|forget/.test(k))).toEqual([])
  })

  it('loads a skill before it writes slides, a quiz or flashcards, and each skill fits a tool result', () => {
    expect(author.skills).toEqual(['designing-slides', 'writing-quiz-questions', 'writing-flashcards'])
    expect(Object.fromEntries(gatesOf(author))).toEqual({
      set_slides: ['designing-slides'],
      set_slide: ['designing-slides'],
      set_quiz: ['writing-quiz-questions'],
      set_flashcards: ['writing-flashcards'],
    })
    for (const skill of author.skills) {
      const { body } = readSkill(skill)
      expect(body.startsWith('SKILL'), skill).toBe(true)
      expect(JSON.stringify({ skill, instructions: body }).length, skill).toBeLessThan(8000)
    }
    expect(author.maxSteps).toBe(22)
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

  it('has set_slide beside set_slides, taking one slide by id', () => {
    const tool = toolsOf(author).find((t) => t.key === 'set_slide')!
    expect(tool.level).toBe('write')
    expect(Object.keys((modelTool(tool).inputSchema as { properties: object }).properties).sort()).toEqual([
      'slide',
      'slide_id',
      'version',
    ])
  })

  it('writes flashcards and notes by version, and reads the notes', () => {
    const shape = (key: string) => {
      const tool = toolsOf(author).find((t) => t.key === key)!
      return [tool.level, Object.keys((modelTool(tool).inputSchema as { properties?: object }).properties ?? {}).sort()]
    }
    expect(shape('set_flashcards')).toEqual(['write', ['flashcards', 'version']])
    expect(shape('add_note')).toEqual(['write', ['text', 'version']])
    expect(shape('remove_note')).toEqual(['write', ['note_id', 'version']])
    expect(shape('read_notes')).toEqual(['read', []])
  })

  it('offers the model every layout, an optional slide id and no image file', () => {
    const slides = toolsOf(author).find((t) => t.key === 'set_slides')!
    const json = JSON.stringify(modelTool(slides).inputSchema)
    for (const layout of ['title', 'points', 'quote', 'comparison', 'steps', 'image'])
      expect(json).toContain(`"${layout}"`)
    // The model keeps a picture by the slide's id. It writes no image object and names no file.
    expect(json).not.toContain('"image":{')
    expect(json).not.toContain('file_id')
  })
})

describe('the image tool (E11-REQ-62, 63)', () => {
  const member = { id: crypto.randomUUID(), isAdmin: false }
  const offered = () =>
    toolsOf(author)
      .filter((t) => t.allow(member))
      .map((t) => t.key)
  afterEach(() => vi.unstubAllEnvs())

  it('is offered only while an image model is configured', () => {
    vi.stubEnv('ONDA_MODEL_IMAGE', '')
    expect(offered()).not.toContain('generate_slide_image')
    expect(offered()).toEqual(expect.arrayContaining(['read_draft', 'set_slides']))
    vi.stubEnv('ONDA_MODEL_IMAGE', 'scripted')
    expect(offered()).toContain('generate_slide_image')
  })

  it('takes a slide, a description and an alt text, never a lesson, a file or a URL', () => {
    const tool = toolsOf(author).find((t) => t.key === 'generate_slide_image')!
    expect(tool.level).toBe('write')
    const properties = Object.keys((modelTool(tool).inputSchema as { properties: object }).properties).sort()
    expect(properties).toEqual(['alt', 'image_prompt', 'slide_id', 'version'])
  })
})

describe('set_quiz explanations', () => {
  it('refuses one that opens with a verdict word, and takes a reason', async () => {
    const { opensWithVerdict } = await import('../draft-tools.ts')
    expect(
      ['Đúng: vì…', 'Sai, bởi…', 'đúng theo trình tự đã nêu', 'Correct. It…', 'Wrong: it…'].map(opensWithVerdict),
    ).toEqual([true, true, true, true, true])
    expect(
      ['Câu hỏi mở mời người kia kể thêm.', 'Sáng nay bạn nêu rõ việc cần sửa.', 'Rightly or not, it…', 'Đúngg'].map(
        opensWithVerdict,
      ),
    ).toEqual([false, false, false, false])
  })
})
