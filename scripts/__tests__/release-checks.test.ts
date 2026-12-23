import { describe, expect, it } from 'vitest'
import { changelogSection, releasedMigrationProblems, releaseTagProblems } from '../release-checks.ts'

describe('releasedMigrationProblems', () => {
  const atTag = { 'a.sql': 'one', 'b.sql': 'two' }
  it('fails a changed file', () => expect(releasedMigrationProblems(atTag, { 'a.sql': 'ONE', 'b.sql': 'two' })).toEqual(['a.sql changed since the release']))
  it('fails a removed file', () => expect(releasedMigrationProblems(atTag, { 'a.sql': 'one' })).toEqual(['b.sql was removed since the release']))
  it('passes a new file', () => expect(releasedMigrationProblems(atTag, { ...atTag, 'c.sql': 'new' })).toEqual([]))
  it('passes with no tag', () => expect(releasedMigrationProblems(null, { 'a.sql': 'x' })).toEqual([]))
})

describe('changelogSection', () => {
  const log = '# Changelog\n\n## 0.2.0\n\nTwo.\n\n### Upgrade notes\n\nNone.\n\n## 0.1.0\n\nOne.\n'
  it('returns the section of a version', () => expect(changelogSection(log, '0.2.0')).toBe('Two.\n\n### Upgrade notes\n\nNone.'))
  it('returns the last section', () => expect(changelogSection(log, '0.1.0')).toBe('One.'))
  it('returns null when missing', () => expect(changelogSection(log, '0.3.0')).toBeNull())
})

describe('releaseTagProblems', () => {
  const log = '## 0.1.0\n\nOne.\n'
  it('passes a matching tag', () => expect(releaseTagProblems('v0.1.0', '0.1.0', log)).toEqual([]))
  it('fails a tag that is not a version tag', () => expect(releaseTagProblems('0.1.0', '0.1.0', log)).toHaveLength(1))
  it('fails a tag that differs from package.json', () => expect(releaseTagProblems('v0.2.0', '0.1.0', '## 0.2.0\n\nx\n')).toHaveLength(1))
  it('fails a version without a changelog section', () => expect(releaseTagProblems('v0.1.0', '0.1.0', '## 0.0.9\n\nx\n')).toHaveLength(1))
})
