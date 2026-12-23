// A migration file is `<version>_<name>.sql`. The Supabase CLI records the version and the name apart.
export const versionOf = (file: string) => file.slice(0, file.indexOf('_'))
export const nameOf = (file: string) => file.slice(file.indexOf('_') + 1).replace(/\.sql$/, '')

export type Plan = { pending: string[] } | { unknown: string[] }

// Pending files in name order, or the recorded versions that no file holds (the database is newer than the image).
export function planMigrations(files: string[], recorded: string[]): Plan {
  const known = new Set(files.map(versionOf))
  const unknown = recorded.filter((v) => !known.has(v))
  if (unknown.length > 0) return { unknown }
  const done = new Set(recorded)
  return { pending: [...files].sort().filter((f) => !done.has(versionOf(f))) }
}

export type DatabaseState = 'match' | 'behind' | 'ahead'

export function databaseState(files: string[], newestRecorded: string | null): DatabaseState {
  const newest = [...files].sort().map(versionOf).at(-1)!
  if (newestRecorded === newest) return 'match'
  return newestRecorded !== null && newestRecorded > newest ? 'ahead' : 'behind'
}
