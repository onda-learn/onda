// AD-3, AD-8, AD-9: privileged code, Storage and the video player each have one home.
// Nothing outside app/studio/ imports the dev-only studio.
// no-restricted-imports options replace each other, so each file group gets its full list.
const SERVICE = {
  regex: '(^|/)server/privileged/service-client$',
  message: 'service-client-boundary: only server/privileged/ imports the service client (AD-3).',
}
const STUDIO = {
  regex: '(^|/)app/studio(/|$)',
  message: 'studio-boundary: production code never imports from app/studio/ (the studio is dev-only).',
}
// The tool is installed on a member's computer and runs without the application.
const CLI = {
  regex: '^(@/|\\./|(\\.\\./)+)cli(/|$)',
  message: 'tool-boundary: the application never imports from cli/.',
}
const APPLICATION = {
  regex: '^(@/|(\\.\\./)+(app|server|features|scripts|lint|supabase|evals|tests|messages)(/|$))',
  message: 'tool-boundary: cli/ imports nothing from the application.',
}
const PLAYERS = ['react-player', 'hls.js', '@vimeo/player', 'youtube-player'].map((name) => ({
  name,
  message: 'player-boundary: only features/learning/components/video-player.tsx imports a player (AD-9).',
}))

const AI_MESSAGE = 'ai-boundary: only server/agents/gateway.ts imports an AI package (ADR-0004).'
const AI = {
  paths: [{ name: 'ai', message: AI_MESSAGE }],
  patterns: [{ regex: '^(ai/|@ai-sdk/)', message: AI_MESSAGE }],
}

const FSRS_MESSAGE = 'scheduler-boundary: only server/review/schedule-review.ts imports ts-fsrs (ADR-0026).'
const FSRS = {
  paths: [{ name: 'ts-fsrs', message: FSRS_MESSAGE }],
  patterns: [{ regex: '^ts-fsrs/', message: FSRS_MESSAGE }],
}

const SERVICE_HOME = 'server/privileged/**'
const STUDIO_HOME = ['app/studio/**', 'tests/**'] // the studio and its browser tests
const PLAYER_HOME = 'features/learning/components/video-player.tsx'
const GATEWAY_HOME = 'server/agents/gateway.ts'
const SCHEDULER_HOME = 'server/review/schedule-review.ts'
const TOOL_HOME = 'cli/**'
const files = ['**/*.{ts,tsx,mjs}']

// Every group lists the AI packages and the scheduler, except the one home of each.
const imports = ({ patterns = [], paths = [] }, ai = AI, fsrs = FSRS) => ({
  'no-restricted-imports': [
    'error',
    { patterns: [CLI, ...patterns, ...ai.patterns, ...fsrs.patterns], paths: [...paths, ...ai.paths, ...fsrs.paths] },
  ],
})

const boundaries = [
  {
    name: 'import-boundaries/default',
    files,
    ignores: [SERVICE_HOME, PLAYER_HOME, GATEWAY_HOME, SCHEDULER_HOME, TOOL_HOME, ...STUDIO_HOME],
    rules: imports({ patterns: [SERVICE, STUDIO], paths: PLAYERS }),
  },
  {
    name: 'import-boundaries/gateway',
    files: [GATEWAY_HOME],
    rules: imports({ patterns: [SERVICE, STUDIO], paths: PLAYERS }, { patterns: [], paths: [] }, FSRS),
  },
  {
    name: 'import-boundaries/scheduler',
    files: [SCHEDULER_HOME],
    rules: imports({ patterns: [SERVICE, STUDIO], paths: PLAYERS }, AI, { patterns: [], paths: [] }),
  },
  {
    name: 'import-boundaries/privileged',
    files: [SERVICE_HOME],
    ignores: [PLAYER_HOME],
    rules: imports({ patterns: [STUDIO], paths: PLAYERS }),
  },
  { name: 'import-boundaries/player', files: [PLAYER_HOME], rules: imports({ patterns: [SERVICE, STUDIO] }) },
  // The studio and its tests may import the studio.
  { name: 'import-boundaries/studio', files: STUDIO_HOME, rules: imports({ patterns: [SERVICE], paths: PLAYERS }) },
  {
    name: 'import-boundaries/tool',
    files: [TOOL_HOME],
    rules: { 'no-restricted-imports': ['error', { patterns: [APPLICATION, ...AI.patterns], paths: AI.paths }] },
  },
  {
    name: 'storage-boundary',
    files,
    ignores: ['server/privileged/storage.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "MemberExpression[property.name='storage']",
          message: 'storage-boundary: call the Storage API only from server/privileged/storage.ts (AD-8).',
        },
      ],
    },
  },
]

export default boundaries
