import { describe, expect, it } from 'vitest'
import { databaseState, planMigrations } from '../plan.ts'

const files = ['20260102_b.sql', '20260101_a.sql', '20260103_c.sql']

describe('planMigrations', () => {
  it('lists the unrecorded files in name order', () => {
    expect(planMigrations(files, ['20260101'])).toEqual({ pending: ['20260102_b.sql', '20260103_c.sql'] })
  })
  it('has nothing pending when every file is recorded', () => {
    expect(planMigrations(files, ['20260101', '20260102', '20260103'])).toEqual({ pending: [] })
  })
  it('refuses a recorded version that no file holds', () => {
    expect(planMigrations(files, ['20260101', '20269999'])).toEqual({ unknown: ['20269999'] })
  })
})

describe('databaseState', () => {
  it('compares the newest recorded version with the newest file', () => {
    expect(databaseState(files, '20260103')).toBe('match')
    expect(databaseState(files, '20260102')).toBe('behind')
    expect(databaseState(files, null)).toBe('behind')
    expect(databaseState(files, '20269999')).toBe('ahead')
  })
})
