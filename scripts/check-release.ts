import { readFileSync, writeFileSync } from 'node:fs'
import { changelogSection, releaseTagProblems } from './release-checks.ts'

// Usage: node scripts/check-release.ts vX.Y.Z [notes-file]
// Fails when the tag differs from package.json or CHANGELOG.md lacks the version. Writes that version's changelog section to notes-file.
const [tag = '', notesFile] = process.argv.slice(2)
const version: string = JSON.parse(readFileSync('package.json', 'utf8')).version
const changelog = readFileSync('CHANGELOG.md', 'utf8')

const problems = releaseTagProblems(tag, version, changelog)
if (problems.length > 0) {
  console.error(problems.join('\n'))
  process.exit(1)
}
if (notesFile) writeFileSync(notesFile, `${changelogSection(changelog, version)}\n`)
console.log(`Release ${tag} matches package.json and CHANGELOG.md.`)
