import { execSync } from 'node:child_process'
import { copyFileSync, cpSync, mkdirSync, readFileSync, renameSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'

// Usage: node scripts/pack-cli.ts [folder]
// Builds the tool and packs it as <folder>/onda-cli-<version>.tgz, the name the release and the formula use.
const folder = resolve(process.argv[2] ?? 'cli/dist-pack')
const { version } = JSON.parse(readFileSync('cli/package.json', 'utf8'))

// A file left from an older build would ship in the package.
rmSync('cli/dist', { recursive: true, force: true })
// The package carries the terms of the repository. A second copy in Git could drift.
copyFileSync('LICENSE.md', 'cli/LICENSE.md')
// The skill lives where `npx skills add` looks; the package ships it beside dist/.
rmSync('cli/skill', { recursive: true, force: true })
cpSync('skills/onda', 'cli/skill', { recursive: true })
execSync('pnpm cli:build', { stdio: 'inherit' })
mkdirSync(folder, { recursive: true })
// A command line and not an argument list: npm is a .cmd file on Windows, which needs a shell.
const output = execSync(`npm pack ./cli --json --pack-destination "${folder}"`, { encoding: 'utf8' })
const file = join(folder, `onda-cli-${version}.tgz`)
renameSync(join(folder, JSON.parse(output)[0].filename), file)
console.log(file)
