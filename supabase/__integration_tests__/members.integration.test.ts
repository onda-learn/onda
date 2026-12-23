import { beforeAll, describe, expect, it } from 'vitest'
import {
  callers,
  canDelete,
  canRead,
  canUpdate,
  errorCode,
  lessonTree,
  newCaller,
  only,
  readers,
  service,
  setMember,
  stored,
  who,
  type Callers,
} from '@/tests/support/onda-db'

let c: Callers
beforeAll(async () => {
  c = await callers()
})

describe('members: create', () => {
  it('adds an active, non-admin row when Supabase Auth creates a user', async () => {
    const created = await service.auth.admin.createUser({
      email: `it-${crypto.randomUUID()}@example.test`,
      email_confirm: true,
    })
    const id = created.data.user!.id
    expect(await stored('members', { id })).toMatchObject({
      id,
      status: 'active',
      is_admin: false,
      is_deleted: false,
      deleted_at: null,
      display_name: null,
      nickname: null,
      locale: null,
      avatar: null,
    })
  })

  it('refuses the deletion of an Auth user who has a row', async () => {
    const created = await service.auth.admin.createUser({
      email: `it-${crypto.randomUUID()}@example.test`,
      email_confirm: true,
    })
    const id = created.data.user!.id
    const res = await service.auth.admin.deleteUser(id)
    expect(res.error).not.toBeNull()
    expect((await service.auth.admin.getUserById(id)).data.user?.id).toBe(id)
    expect(await stored('members', { id })).not.toBeNull()
  })

  it('gives no caller an insert right', async () => {
    for (const name of ['admin', 'member', 'anon'] as const) {
      const id = crypto.randomUUID()
      await c[name].client.from('members').insert({ id })
      expect(await stored('members', { id })).toBeNull()
    }
  })
})

describe('members: read', () => {
  it('lets a member read only their own row, while active', async () => {
    expect(await readers(c, 'members', { id: c.member.id })).toEqual(only('member'))
    expect(await readers(c, 'members', { id: c.admin.id })).toEqual(only('admin'))
    expect(await canRead(c.suspended, 'members', { id: c.suspended.id })).toBe(false)
    expect(await canRead(c.removed, 'members', { id: c.removed.id })).toBe(false)
  })
})

describe('members: update', () => {
  it('lets a member change display_name, nickname and locale on their own row', async () => {
    const m = await newCaller()
    expect(await canUpdate(m, 'members', { id: m.id }, { display_name: 'Lan', nickname: 'L', locale: 'vi' })).toBe(true)
    expect(await canUpdate(m, 'members', { id: m.id }, { locale: 'en-GB' })).toBe(true)
    expect(await canUpdate(m, 'members', { id: m.id }, { display_name: null })).toBe(true)
  })

  it('lets a member pick and clear their own avatar (E08-REQ-24.2)', async () => {
    const m = await newCaller()
    expect(await canUpdate(m, 'members', { id: m.id }, { avatar: 'turtle' })).toBe(true)
    expect(await canUpdate(m, 'members', { id: m.id }, { avatar: null })).toBe(true)
  })

  it("refuses every caller changing another member's avatar (E08-REQ-24.7)", async () => {
    for (const name of ['admin', 'other', 'suspended', 'removed', 'anon'] as const) {
      expect(await canUpdate(c[name], 'members', { id: c.member.id }, { avatar: 'shark' })).toBe(false)
    }
    expect((await stored('members', { id: c.member.id }))?.avatar).toBeNull()
  })

  it('refuses a member changing status, is_admin or the soft-delete trio on their own row', async () => {
    const m = await newCaller()
    expect(await errorCode(m.client.from('members').update({ is_admin: true }).eq('id', m.id))).toBe('42501')
    expect(await errorCode(m.client.from('members').update({ status: 'suspended' }).eq('id', m.id))).toBe('42501')
    expect(await errorCode(m.client.from('members').update({ is_deleted: true }).eq('id', m.id))).toBe('42501')
    expect(
      await errorCode(m.client.from('members').update({ deleted_at: new Date().toISOString() }).eq('id', m.id)),
    ).toBe('42501')
    expect(await stored('members', { id: m.id })).toMatchObject({
      is_admin: false,
      status: 'active',
      is_deleted: false,
      deleted_at: null,
    })
  })

  it("refuses every caller changing another member's row", async () => {
    for (const name of ['admin', 'other', 'suspended', 'removed', 'anon'] as const) {
      expect(await canUpdate(c[name], 'members', { id: c.member.id }, { display_name: `x-${name}` })).toBe(false)
    }
  })

  it('refuses a suspended or removed member changing their own names', async () => {
    expect(await canUpdate(c.suspended, 'members', { id: c.suspended.id }, { display_name: 'S' })).toBe(false)
    expect(await canUpdate(c.removed, 'members', { id: c.removed.id }, { display_name: 'R' })).toBe(false)
  })
})

describe('members: delete', () => {
  it('gives no caller a delete right', async () => {
    for (const name of who) {
      expect(await canDelete(c[name], 'members', { id: c.member.id })).toBe(false)
      if (c[name].id) expect(await canDelete(c[name], 'members', { id: c[name].id })).toBe(false)
    }
  })
})

describe('members: constraints', () => {
  it('keeps display_name and nickname between 1 and 80 characters', async () => {
    const m = await newCaller()
    expect(await errorCode(m.client.from('members').update({ display_name: '' }).eq('id', m.id))).toBe('23514')
    expect(
      await errorCode(
        m.client
          .from('members')
          .update({ nickname: 'x'.repeat(81) })
          .eq('id', m.id),
      ),
    ).toBe('23514')
    expect(await canUpdate(m, 'members', { id: m.id }, { display_name: 'x'.repeat(80), nickname: 'y' })).toBe(true)
  })

  it('accepts only a language tag as locale', async () => {
    const m = await newCaller()
    for (const bad of ['', 'english', 'vi_VN', '12']) {
      expect(await errorCode(m.client.from('members').update({ locale: bad }).eq('id', m.id))).toBe('23514')
    }
    expect(await canUpdate(m, 'members', { id: m.id }, { locale: 'zh-Hant-TW' })).toBe(true)
  })

  it('accepts only the eight avatar identifiers or no value (E08-REQ-24.5)', async () => {
    const m = await newCaller()
    for (const ok of ['octopus', 'turtle', 'seal', 'puffer', 'shark', 'jelly', 'penguin', 'otter']) {
      expect(await canUpdate(m, 'members', { id: m.id }, { avatar: ok })).toBe(true)
    }
    for (const bad of ['', 'dragon', 'Turtle', 'turtle.svg']) {
      expect(await errorCode(m.client.from('members').update({ avatar: bad }).eq('id', m.id))).toBe('23514')
    }
    expect((await stored('members', { id: m.id }))?.avatar).toBe('otter')
  })

  it('accepts only active or suspended as status', async () => {
    const m = await newCaller()
    const { error } = await service.from('members').update({ status: 'banned' }).eq('id', m.id)
    expect(error?.code).toBe('23514')
  })

  it('keeps is_deleted and deleted_at in agreement, and the system sets deleted_at', async () => {
    const m = await newCaller()
    await setMember(m.id, { is_deleted: true })
    const deleted = await stored('members', { id: m.id })
    expect(deleted?.deleted_at).not.toBeNull()
    await setMember(m.id, { is_deleted: false })
    expect(await stored('members', { id: m.id })).toMatchObject({
      is_deleted: false,
      deleted_at: null,
      deleted_by: null,
    })
    const { error } = await service.from('members').update({ deleted_at: new Date().toISOString() }).eq('id', m.id)
    // The system owns deleted_at, so a stray value is cleared rather than stored.
    expect(error).toBeNull()
    expect((await stored('members', { id: m.id }))?.deleted_at).toBeNull()
  })
})

describe('members: rights change with the same session', () => {
  it('a suspension takes effect at the next read', async () => {
    const admin = await newCaller({ is_admin: true })
    const tree = await lessonTree({ publishedBy: admin.id })
    const m = await newCaller()
    expect(await canRead(m, 'lessons', { id: tree.lessonId })).toBe(true)
    await setMember(m.id, { status: 'suspended' })
    expect(await canRead(m, 'lessons', { id: tree.lessonId })).toBe(false)
    expect(await canRead(m, 'lesson_activities', { id: tree.videoId })).toBe(false)
    expect(await canRead(m, 'members', { id: m.id })).toBe(false)
    await setMember(m.id, { status: 'active' })
    expect(await canRead(m, 'lessons', { id: tree.lessonId })).toBe(true)
  })

  it('a removal takes effect at the next read', async () => {
    const admin = await newCaller({ is_admin: true })
    const tree = await lessonTree({ publishedBy: admin.id })
    const m = await newCaller()
    expect(await canRead(m, 'quiz_questions', { id: tree.questionId })).toBe(true)
    await setMember(m.id, { is_deleted: true })
    expect(await canRead(m, 'lessons', { id: tree.lessonId })).toBe(false)
    expect(await canRead(m, 'quiz_questions', { id: tree.questionId })).toBe(false)
  })

  it('a revoked admin right blocks the next removal of a shared lesson while a published lesson still opens', async () => {
    const a = await newCaller({ is_admin: true })
    const author = await newCaller()
    const published = await lessonTree({ publishedBy: a.id })
    const first = await lessonTree({ authorId: author.id, shared: true })
    const second = await lessonTree({ authorId: author.id, shared: true })
    expect(await canUpdate(a, 'lessons', { id: first.lessonId }, { is_deleted: true })).toBe(true)
    await setMember(a.id, { is_admin: false })
    expect(await canUpdate(a, 'lessons', { id: second.lessonId }, { is_deleted: true })).toBe(false)
    expect(await canRead(a, 'quiz_question_keys', { question_id: second.questionId })).toBe(false)
    expect(await canRead(a, 'lessons', { id: published.lessonId })).toBe(true)
  })

  it("a suspension hides the author's own draft and its parts at the next read", async () => {
    const m = await newCaller()
    const tree = await lessonTree({ authorId: m.id })
    expect(await canRead(m, 'lessons', { id: tree.lessonId })).toBe(true)
    await setMember(m.id, { status: 'suspended' })
    expect(await canRead(m, 'lessons', { id: tree.lessonId })).toBe(false)
    expect(await canRead(m, 'quiz_question_keys', { question_id: tree.questionId })).toBe(false)
    expect(await canUpdate(m, 'lessons', { id: tree.lessonId }, { title: 'Still mine' })).toBe(false)
  })
})
