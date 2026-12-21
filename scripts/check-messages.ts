import { readFileSync } from 'node:fs'
import { diffMessageKeys } from '../server/i18n/message-keys.ts'

const read = (name: string) => JSON.parse(readFileSync(`messages/${name}.json`, 'utf8'))
const problems = diffMessageKeys(read('en'), read('vi'))

if (problems.length > 0) {
  console.error(`Message files differ:\n${problems.map((p) => `  ${p}`).join('\n')}`)
  process.exit(1)
}
console.log('Message files hold the same keys.')
