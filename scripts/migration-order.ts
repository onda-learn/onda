// Pure rule behind check:migrations. No git, no files.

// Migrations run in name order, so a new one comes after every one on main. A date in the future would push the next
// `supabase migration new` before it. `now` is UTC, as in the file names.
export function migrationOrderProblems(onMain: string[], files: string[], now: string): string[] {
  const main = new Set(onMain)
  // A renamed file has left the branch, so it does not count as the newest.
  const newest = files
    .filter((f) => main.has(f))
    .sort()
    .at(-1)
  const seen = new Map<string, string>()
  return [...files].sort().flatMap((file) => {
    const version = file.match(/^(\d{14})_.+\.sql$/)?.[1]
    if (!version) return [`${file} is not named <YYYYMMDDHHMMSS>_<name>.sql`]
    const twin = seen.get(version)
    if (twin) return [`${file} has the version of ${twin}`]
    seen.set(version, file)
    if (version > now) return [`${file} is dated in the future (now ${now} UTC)`]
    if (newest && !main.has(file) && file < newest) return [`${file} does not come after ${newest}, the newest on main`]
    return []
  })
}
