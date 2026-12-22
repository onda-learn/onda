import { agents } from '../server/agents/definitions.ts'
import { checkAgents } from '../server/agents/check-agents.ts'
import { skillsRoot } from '../server/agents/skills.ts'

const faults = checkAgents(Object.values(agents), skillsRoot())
if (faults.length > 0) {
  console.error(`Agent skills break the rules of ADR-0024:\n${faults.map((f) => `  ${f}`).join('\n')}`)
  process.exit(1)
}
console.log('Agent skills hold no script, match their folders, exist, and name only tools their agents list.')
