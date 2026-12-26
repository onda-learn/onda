import { readFileSync, writeFileSync } from 'node:fs'
import { changelogSection, releaseTagProblems, toolVersionProblems, workerImageProblems } from './release-checks.ts'

// Usage: node scripts/check-release.ts vX.Y.Z [notes-file]
// Fails when the tag or the tool's version differs from package.json, CHANGELOG.md lacks the version or the Vercel worker names another image. Writes that version's changelog section to notes-file.
const [tag = '', notesFile] = process.argv.slice(2)
const version: string = JSON.parse(readFileSync('package.json', 'utf8')).version
const toolVersion: string = JSON.parse(readFileSync('cli/package.json', 'utf8')).version
const changelog = readFileSync('CHANGELOG.md', 'utf8')

const problems = [
  ...releaseTagProblems(tag, version, changelog),
  ...toolVersionProblems(toolVersion, version),
  ...workerImageProblems(readFileSync('deploy/vercel-worker/Dockerfile', 'utf8'), version),
]
if (problems.length > 0) {
  console.error(problems.join('\n'))
  process.exit(1)
}
if (notesFile) writeFileSync(notesFile, `${changelogSection(changelog, version)}\n`)
console.log(`Release ${tag} matches package.json, the tool, CHANGELOG.md and the Vercel worker.`)
