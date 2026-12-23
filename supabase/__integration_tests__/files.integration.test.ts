import { beforeAll, describe, expect, it } from 'vitest'
import {
  callers,
  deleters,
  inserters,
  newFile,
  only,
  readers,
  service,
  stored,
  update,
  updaters,
  type Callers,
} from '@/tests/support/onda-db'

let c: Callers
beforeAll(async () => {
  c = await callers()
})

const table = 'files'
const fileRow = () => ({
  id: crypto.randomUUID(),
  purpose: 'video',
  filename: 'v.mp4',
  media_type: 'video/mp4',
  size_bytes: 5,
})
const serviceCode = async (q: PromiseLike<{ error: { code?: string } | null }>) => (await q).error?.code ?? null

describe('files: create', () => {
  it('gives no caller an insert right; the server creates the row', async () => {
    expect(
      await inserters(c, table, async () => {
        const row = fileRow()
        return { row, key: { id: row.id } }
      }),
    ).toEqual(only())
    expect(await stored(table, { id: await newFile() })).toMatchObject({
      status: 'pending',
      verified_at: null,
      is_deleted: false,
    })
  })
})

describe('files: read', () => {
  it('shows a file to admins only', async () => {
    expect(await readers(c, table, { id: await newFile() })).toEqual(only('admin'))
  })

  it('returns a deleted file to no one', async () => {
    const id = await newFile()
    await update(table, { id }, { is_deleted: true })
    expect(await readers(c, table, { id })).toEqual(only())
  })
})

describe('files: update', () => {
  it('gives no caller an update right; the server verifies the file', async () => {
    expect(await updaters(c, table, async () => ({ id: await newFile() }), { filename: 'renamed.mp4' })).toEqual(only())
    const id = await newFile()
    await update(table, { id }, { status: 'verified', verified_at: new Date().toISOString() })
    expect(await stored(table, { id })).toMatchObject({ status: 'verified' })
  })
})

describe('files: delete', () => {
  it('gives no caller a delete right', async () => {
    expect(await deleters(c, table, async () => ({ id: await newFile() }))).toEqual(only())
  })

  it('soft-deletes through the server, which sets deleted_at and no deleted_by', async () => {
    const id = await newFile()
    await update(table, { id }, { is_deleted: true })
    const row = await stored(table, { id })
    expect(row).toMatchObject({ is_deleted: true, deleted_by: null })
    expect(row?.deleted_at).not.toBeNull()
  })
})

describe('files: constraints', () => {
  it('keeps filename 1 to 255 characters and size above 0', async () => {
    expect(await serviceCode(service.from(table).insert({ ...fileRow(), filename: '' }))).toBe('23514')
    expect(await serviceCode(service.from(table).insert({ ...fileRow(), filename: 'x'.repeat(256) }))).toBe('23514')
    expect(await serviceCode(service.from(table).insert({ ...fileRow(), size_bytes: 0 }))).toBe('23514')
    expect(await serviceCode(service.from(table).insert({ ...fileRow(), filename: 'x'.repeat(255) }))).toBeNull()
  })

  it('accepts only the known purposes and statuses', async () => {
    expect(await serviceCode(service.from(table).insert({ ...fileRow(), purpose: 'avatar' }))).toBe('23514')
    expect(await serviceCode(service.from(table).insert({ ...fileRow(), status: 'scanning' }))).toBe('23514')
    for (const purpose of ['video', 'source_document', 'slide_image'])
      expect(await serviceCode(service.from(table).insert({ ...fileRow(), purpose }))).toBeNull()
  })

  it('sets verified_at exactly when verified', async () => {
    const id = await newFile()
    expect(await serviceCode(service.from(table).update({ status: 'verified' }).eq('id', id))).toBe('23514')
    expect(await serviceCode(service.from(table).update({ verified_at: new Date().toISOString() }).eq('id', id))).toBe(
      '23514',
    )
  })

  it('never returns a verified file to pending', async () => {
    const id = await newFile()
    await update(table, { id }, { status: 'verified', verified_at: new Date().toISOString() })
    expect(await serviceCode(service.from(table).update({ status: 'pending', verified_at: null }).eq('id', id))).toBe(
      '23514',
    )
  })
})
