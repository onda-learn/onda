// Three promises of the ADRs, as lint rules.
// ADR-0004: a tool exists only through defineTool. ADR-0008: a model name lives in the gateway only.
// ADR-0029: only the worker opens a database connection.
const TOOL_TYPES = /^(Tool|ToolRegistry)$/
const MODEL_NAME = /(^|[^a-z])(gpt-|claude-|gemini-|deepseek|llama|mistral|qwen|text-embedding-)|^openai-compatible:/i

const plugin = {
  rules: {
    // ADR-0004: `as Tool`, `<Tool>x` and `satisfies Tool` skip the factory. Tool also carries a brand that only defineTool adds, so tsc rejects a hand-built literal.
    'no-tool-cast': {
      meta: { type: 'problem', schema: [] },
      create: (context) => {
        const check = (node) => {
          const type = node.typeAnnotation
          if (type?.type === 'TSTypeReference' && TOOL_TYPES.test(type.typeName?.name ?? '')) {
            context.report({
              node,
              message: 'tool-factory: build a tool with defineTool, never cast to Tool (ADR-0004).',
            })
          }
        }
        return { TSAsExpression: check, TSTypeAssertion: check, TSSatisfiesExpression: check }
      },
    },
    // ADR-0008: a string that names a model belongs in settings, read only by server/agents/gateway.ts.
    'no-model-name': {
      meta: { type: 'problem', schema: [] },
      create: (context) => {
        const check = (node, text) => {
          if (MODEL_NAME.test(text))
            context.report({
              node,
              message:
                'model-name: name a model class, never a model. Only server/agents/gateway.ts reads the model settings (ADR-0008).',
            })
        }
        return {
          Literal: (node) => typeof node.value === 'string' && check(node, node.value),
          TemplateElement: (node) => check(node, node.value.cooked ?? ''),
        }
      },
    },
  },
}

const POSTGRES_MESSAGE =
  'database-driver-boundary: only server/worker/ and the db:migrate command open a Postgres connection. Elsewhere import the type only (ADR-0029).'
const code = ['**/*.{ts,tsx}']

const adrRules = [
  {
    name: 'adr-rules/tool-factory',
    files: code,
    ignores: ['server/agents/tool.ts'],
    plugins: { adr: plugin },
    rules: { 'adr/no-tool-cast': 'error' },
  },
  {
    // Outside the rule: the gateway (the settings module), tests, evals, scripts and tool configs (fake models in fixtures).
    name: 'adr-rules/model-name',
    files: code,
    ignores: [
      'server/agents/gateway.ts',
      '**/__tests__/**',
      '**/__integration_tests__/**',
      'tests/**',
      'evals/**',
      'scripts/**',
      '*.config.ts',
    ],
    plugins: { adr: plugin },
    rules: { 'adr/no-model-name': 'error' },
  },
  {
    // Outside the rule: the worker, the database command (ADR-0037), tests, evals and scripts. A type-only import opens nothing.
    name: 'adr-rules/database-driver',
    files: code,
    ignores: [
      'server/worker/**',
      'server/migrations/main.ts',
      '**/__tests__/**',
      '**/__integration_tests__/**',
      'tests/**',
      'evals/**',
      'scripts/**',
    ],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        { paths: [{ name: 'postgres', message: POSTGRES_MESSAGE, allowTypeImports: true }] },
      ],
    },
  },
]

export default adrRules
