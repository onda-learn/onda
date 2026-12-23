// Stops the server at start when a Supabase setting is missing. The build sets no setting, so it skips the check.
// The check lives in its own file because process.exit is a Node API, which the Edge bundle must not see.
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.NEXT_PHASE === 'phase-production-build') return
  const { checkSettingsAtStart } = await import('@/server/settings/check-at-start')
  checkSettingsAtStart()
}
