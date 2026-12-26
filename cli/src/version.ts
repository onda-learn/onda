import { readFileSync } from 'node:fs'

// Source and compiled files sit at the same depth below the package file.
export const version: string = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version
