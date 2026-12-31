import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// The operations of /api/v1 that members' tools call. An older tool stays in use after an upgrade, so a line is added
// here and never changed or removed (ADR-0049).
const released = [
  'POST /pairings',
  'POST /pairings/collect',
  'GET /session',
  'POST /session/renew',
  'POST /session/end',
  'POST /lessons',
  'GET /lessons',
  'GET /lessons/{id}',
  'PUT /lessons/{id}',
  'POST /lessons/{id}/share',
  'DELETE /lessons/{id}',
  'POST /files',
  'POST /files/{id}/verify',
  'POST /files/{id}/link',
  'POST /courses',
  'GET /courses',
  'GET /courses/{id}',
  'PATCH /courses/{id}',
  'PUT /courses/{id}/arrangement',
  'POST /courses/{id}/publish',
  'POST /courses/{id}/unpublish',
  'DELETE /courses/{id}',
  'GET /lessons/placeable',
  'POST /courses/{id}/candidates',
  'GET /courses/{id}/members',
  'PUT /courses/{id}/members/{memberId}',
  'DELETE /courses/{id}/members/{memberId}',
  'POST /courses/{id}/opening',
  'GET /openings',
  'POST /courses/{id}/opening/approve',
  'POST /courses/{id}/opening/decline',
  'POST /courses/{id}/feature',
  'POST /courses/{id}/unfeature',
  'POST /courses/{id}/disable',
  'POST /courses/{id}/enable',
  'POST /lessons/{id}/update',
  'POST /documents/text',
  'GET /reviews',
  'POST /lessons/{id}/approve',
  'POST /lessons/{id}/decline',
  'POST /lessons/{id}/remove',
  'POST /lessons/{id}/copy',
]

const commands: { name: string; operation?: { method: string; path: string } }[] = JSON.parse(
  execFileSync(process.execPath, ['cli/src/main.ts', 'commands'], { encoding: 'utf8' }),
)

describe('the operations of the public API', () => {
  it.each(released)('serves %s', (operation) => {
    const [method, path] = operation.split(' ') as [string, string]
    const file = `app/api/v1${path.replace(/\{(\w+)\}/g, '[$1]')}/route.ts`
    expect(existsSync(file), file).toBe(true)
    expect(readFileSync(file, 'utf8')).toMatch(new RegExp(`export (async function|const) ${method}\\b`))
  })

  it('serves every command of the tool', () => {
    const called = commands.flatMap((c) => (c.operation ? [`${c.operation.method} ${c.operation.path}`] : []))
    expect(called.filter((operation) => !released.includes(operation))).toEqual([])
  })
})
