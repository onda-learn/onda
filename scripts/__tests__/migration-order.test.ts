import { describe, expect, it } from 'vitest'
import { migrationOrderProblems } from '../migration-order.ts'

const now = '20260103000000'
const base = ['20260101000000_a.sql', '20260102000000_b.sql']

describe('migrationOrderProblems', () => {
  it('passes a new file after the newest on main', () =>
    expect(migrationOrderProblems(base, [...base, '20260102000001_c.sql'], now)).toEqual([]))
  it('fails a new file before the newest on main', () =>
    expect(migrationOrderProblems(base, [...base, '20260101120000_c.sql'], now)).toEqual([
      '20260101120000_c.sql does not come after 20260102000000_b.sql, the newest on main',
    ]))
  it('fails two files with one version', () =>
    expect(migrationOrderProblems(base, [...base, '20260102000000_c.sql'], now)).toHaveLength(1))
  it('fails two new files with one version', () =>
    expect(migrationOrderProblems(base, [...base, '20260102000001_c.sql', '20260102000001_d.sql'], now)).toEqual([
      '20260102000001_d.sql has the version of 20260102000001_c.sql',
    ]))
  it('fails a file dated in the future', () =>
    expect(migrationOrderProblems(base, [...base, '20260104000000_c.sql'], now)).toEqual([
      '20260104000000_c.sql is dated in the future (now 20260103000000 UTC)',
    ]))
  it('fails a name without a 14-digit version', () =>
    expect(migrationOrderProblems(base, [...base, 'c.sql'], now)).toEqual([
      'c.sql is not named <YYYYMMDDHHMMSS>_<name>.sql',
    ]))
  it('ignores a file on main that the branch renamed', () =>
    expect(migrationOrderProblems([...base, '20260109000000_c.sql'], [...base, '20260102000001_c.sql'], now)).toEqual(
      [],
    ))
})
