import { callScripted } from './scripted-model.ts'
import { ModelError, type ModelReply, type ModelRequest } from './model-types.ts'

// The only way to call a model, and the only file that may import an AI package (lint enforces it).
// Settings are environment variables. Code names a class; settings map the class to a model
// (ADR-0008, ADR-0023). Agents never name a model.

export const modelClasses = ['light', 'dialogue', 'tool-heavy', 'reasoning'] as const
export type ModelClass = (typeof modelClasses)[number]

const settingName: Record<ModelClass, string> = {
  light: 'ONDA_MODEL_LIGHT',
  dialogue: 'ONDA_MODEL_DIALOGUE',
  'tool-heavy': 'ONDA_MODEL_TOOL_HEAVY',
  reasoning: 'ONDA_MODEL_REASONING',
}

type Env = Record<string, string | undefined>

// The scripted model never runs in production.
const scriptedAllowed = (env: Env) => env.NODE_ENV === 'test' || env.NODE_ENV === 'development'

function setting(cls: ModelClass, env: Env): string | undefined {
  const value = env[settingName[cls]]?.trim()
  return value && (value !== 'scripted' || scriptedAllowed(env)) ? value : undefined
}

// An unset class takes the model of the next stronger one. Work never moves to a weaker class.
export function resolveModel(cls: ModelClass, env: Env = process.env): string {
  for (const stronger of modelClasses.slice(modelClasses.indexOf(cls))) {
    const value = setting(stronger, env)
    if (value) return value
  }
  throw new ModelError('no_model', false)
}

// True when a conversation can run: the dialogue class resolves.
export function isModelConfigured(env: Env = process.env): boolean {
  try {
    resolveModel('dialogue', env)
    return true
  } catch {
    return false
  }
}

export type CallOptions = { modelClass: ModelClass; maxOutputTokens: number; signal: AbortSignal; onText?: (text: string) => void; env?: Env }

export async function callModel(request: ModelRequest, opts: CallOptions): Promise<ModelReply> {
  const model = resolveModel(opts.modelClass, opts.env ?? process.env)
  if (model === 'scripted') return callScripted(request, opts)
  // No provider package is installed yet.
  throw new ModelError('provider_unavailable', false)
}
