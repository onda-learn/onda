import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { ModelClass } from './gateway.ts'
import { readSkill } from './skills.ts'
import { modelTool, type Member } from './tool.ts'
import { toolsOf, type ToolRegistry, tools as registry } from './tools.ts'

// An agent is a declaration (ADR-0004). The worker and the web server both import this file, so it
// uses relative `.ts` imports only.
export type AgentDefinition = {
  key: string
  promptFile: string
  tools: readonly string[]
  skills: readonly string[]
  // The class of model the agent's main loop uses (ADR-0008). Settings map the class to a model.
  modelClass: ModelClass
  maxSteps: number
  maxOutputTokens: number
  // Which members may use the agent. A run of any other member fails without a model call.
  allow: (member: Member) => boolean
  // Where the skill folders live. Unset: the repository's own. Tests point it elsewhere.
  skillsDir?: string
}

// Read from the working directory: both processes start at the repository root.
const prompt = (file: string) => readFileSync(join(process.cwd(), 'server/agents/prompts', file), 'utf8').trim()

export const safetyRules = prompt('safety-rules.md')

export const may: AgentDefinition = {
  key: 'may',
  promptFile: 'may.md',
  tools: [
    'get_lesson',
    'read_transcript',
    'read_slides',
    'read_reference',
    'get_question',
    'list_pages',
    'read_page',
    'search_lessons',
    'read_lesson_part',
    'get_learner',
    'get_learning_path',
    'remember',
    'forget',
    'read_journal',
  ],
  skills: [
    'explain-passage',
    'guide-with-questions',
    'role-play',
    'about-onda',
    'find-in-lessons',
    // After find-in-lessons: a refused tool names the first skill that unlocks it.
    'socratic-dialogue',
    'open-conversation',
    'first-meeting',
  ],
  modelClass: 'dialogue',
  maxSteps: 12,
  maxOutputTokens: 1024,
  allow: () => true,
}

// The member meets this agent as Mây, in the conversation of one draft. Its main loop chooses tools over several steps.
export const author: AgentDefinition = {
  key: 'author',
  promptFile: 'author.md',
  tools: [
    'get_learner',
    'read_draft',
    'set_lesson_basics',
    'set_slides',
    'set_slide',
    'set_quiz',
    'set_flashcards',
    'read_notes',
    'add_note',
    'remove_note',
    'generate_slide_image',
  ],
  skills: ['designing-slides', 'writing-quiz-questions', 'writing-flashcards'],
  modelClass: 'tool-heavy',
  // A first draft with its skill loads is about 13 steps. The rest is room for notes and a retry.
  maxSteps: 22,
  maxOutputTokens: 4096,
  allow: () => true,
}

export const agents: Record<string, AgentDefinition> = { may, author }

// One line for each skill the agent lists, from the skill's own description.
const skillIndex = (agent: AgentDefinition) => {
  if (agent.skills.length === 0) return ''
  const lines = agent.skills.map((name) => `- ${name}: ${readSkill(name, agent.skillsDir).description}`)
  return `Skills. Load one with load_skill when its description fits the task.\n${lines.join('\n')}`
}

// The only way to build system text, so no agent can leave out the shared rules. It never holds a changing part.
export const systemText = (agent: AgentDefinition) =>
  [safetyRules, prompt(agent.promptFile), skillIndex(agent)].filter(Boolean).join('\n\n')

// Covers the system text, so the skill index too, and every tool the agent lists as the model sees it.
export const definitionHash = (agent: AgentDefinition, toolRegistry: ToolRegistry = registry) =>
  createHash('sha256')
    .update(
      JSON.stringify({
        key: agent.key,
        system: systemText(agent),
        tools: toolsOf(agent, toolRegistry).map(modelTool),
        skills: agent.skills,
        maxSteps: agent.maxSteps,
        maxOutputTokens: agent.maxOutputTokens,
      }),
    )
    .digest('hex')
