// AD-3, AD-8, AD-9: privileged code, Storage and the video player each have one home.
// no-restricted-imports options replace each other, so each file group gets its full list.
const SERVICE = {
  regex: '(^|/)server/privileged/service-client$',
  message: 'service-client-boundary: only server/privileged/ imports the service client (AD-3).',
}
const PLAYERS = ['react-player', 'hls.js', '@vimeo/player', 'youtube-player'].map((name) => ({
  name,
  message: 'player-boundary: only features/learning/components/video-player.tsx imports a player (AD-9).',
}))

const SERVICE_HOME = 'server/privileged/**'
const PLAYER_HOME = 'features/learning/components/video-player.tsx'
const files = ['**/*.{ts,tsx,mjs}']

const imports = (opts) => ({ 'no-restricted-imports': ['error', opts] })

const boundaries = [
  { name: 'import-boundaries/default', files, ignores: [SERVICE_HOME, PLAYER_HOME], rules: imports({ patterns: [SERVICE], paths: PLAYERS }) },
  { name: 'import-boundaries/privileged', files: [SERVICE_HOME], ignores: [PLAYER_HOME], rules: imports({ paths: PLAYERS }) },
  { name: 'import-boundaries/player', files: [PLAYER_HOME], rules: imports({ patterns: [SERVICE] }) },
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
