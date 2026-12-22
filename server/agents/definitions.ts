import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

// An agent is a declaration (ADR-0004). The worker and the web server both import this file, so it
// uses relative `.ts` imports only.
export type AgentDefinition = {
  key: string
  promptFile: string
  tools: readonly string[]
  skills: readonly string[]
  maxSteps: number
  maxOutputTokens: number
}

// Read from the working directory: both processes start at the repository root.
const prompt = (file: string) => readFileSync(join(process.cwd(), 'server/agents/prompts', file), 'utf8').trim()

export const safetyRules = prompt('safety-rules.md')

export const may: AgentDefinition = { key: 'may', promptFile: 'may.md', tools: [], skills: [], maxSteps: 4, maxOutputTokens: 1024 }

export const agents: Record<string, AgentDefinition> = { may }

// The only way to build system text, so no agent can leave out the shared rules. It never holds a changing part.
export const systemText = (agent: AgentDefinition) => `${safetyRules}\n\n${prompt(agent.promptFile)}`

export const definitionHash = (agent: AgentDefinition) =>
  createHash('sha256')
    .update(JSON.stringify({ key: agent.key, system: systemText(agent), tools: agent.tools, skills: agent.skills, maxSteps: agent.maxSteps, maxOutputTokens: agent.maxOutputTokens }))
    .digest('hex')
