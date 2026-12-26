// Pure rules behind check:migrations and check:release. No git, no files.

// A released migration never changes (ADR-0037). `atTag` is null when no release tag exists yet.
export function releasedMigrationProblems(atTag: Record<string, string> | null, now: Record<string, string>): string[] {
  if (!atTag) return []
  return Object.entries(atTag).flatMap(([name, text]) =>
    !(name in now)
      ? [`${name} was removed since the release`]
      : now[name] !== text
        ? [`${name} changed since the release`]
        : [],
  )
}

// The body of the `## <version>` section, or null.
export function changelogSection(changelog: string, version: string): string | null {
  const lines = changelog.split('\n')
  const start = lines.indexOf(`## ${version}`)
  if (start < 0) return null
  const end = lines.findIndex((line, i) => i > start && line.startsWith('## '))
  return lines
    .slice(start + 1, end < 0 ? undefined : end)
    .join('\n')
    .trim()
}

export function releaseTagProblems(tag: string, packageVersion: string, changelog: string): string[] {
  const version = tag.match(/^v(\d+\.\d+\.\d+)$/)?.[1]
  if (!version) return [`tag ${tag} is not of the form vX.Y.Z`]
  if (version !== packageVersion) return [`tag ${tag} differs from the package.json version ${packageVersion}`]
  if (!changelogSection(changelog, version)) return [`CHANGELOG.md has no "## ${version}" section`]
  return []
}

// The Vercel worker runs the published image, which must be the version of the web app beside it (ADR-0041).
export function workerImageProblems(dockerfile: string, version: string): string[] {
  const image = `ghcr.io/onda-learn/onda:${version}`
  return dockerfile.split('\n').includes(`FROM ${image}`)
    ? []
    : [`deploy/vercel-worker/Dockerfile must start FROM ${image}`]
}

// The tool is released with the application, and a command names the lowest version it needs.
export function toolVersionProblems(toolVersion: string, version: string): string[] {
  return toolVersion === version ? [] : [`cli/package.json has version ${toolVersion} and package.json ${version}`]
}
