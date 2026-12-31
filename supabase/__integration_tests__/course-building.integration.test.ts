import { beforeAll, describe, expect, it } from 'vitest'
import {
  callers,
  canDelete,
  canInsert,
  canUpdate,
  draftLesson,
  insert,
  lessonTree,
  newCaller,
  service,
  setMember,
  share,
  stored,
  type Caller,
  type Callers,
  type Row,
} from '@/tests/support/onda-db'

let c: Callers
beforeAll(async () => {
  c = await callers()
})

// In these tests `member` owns the course.
const newCourse = async (extra: Row = {}) =>
  (await insert('courses', { title: 'Course', created_by: c.member.id, ...extra })).id as string
const published = () => lessonTree({ publishedBy: c.admin.id })
const lecture = (lessons: string[], id: string = crypto.randomUUID(), title = 'Lecture') => ({ id, title, lessons })
const arrange = async (who: Caller, p_course: string, p_lectures: unknown) => {
  const { error } = await who.client.rpc('arrange_course', { p_course, p_lectures })
  return { code: error?.code ?? null, detail: error?.details ?? null }
}
const cover = async (who: Caller, p_course: string, p_preset: string | null, p_file: string | null) =>
  (await who.client.rpc('set_course_cover', { p_course, p_preset, p_file })).error?.code ?? null

// The stored arrangement: every lecture in order with its lessons in order.
async function arrangement(courseId: string) {
  const [lectures, placements] = await Promise.all([
    service.from('lectures').select('id, title, position').eq('course_id', courseId).order('position'),
    service
      .from('lecture_lessons')
      .select('id, lecture_id, lesson_id, position')
      .eq('course_id', courseId)
      .order('position'),
  ])
  return lectures.data!.map((l) => ({
    id: l.id,
    title: l.title,
    lessons: placements.data!.filter((p) => p.lecture_id === l.id).map((p) => p.lesson_id),
  }))
}
const placementId = async (course_id: string, lesson_id: string) =>
  (await stored('lecture_lessons', { course_id, lesson_id }))?.id

describe('arrange_course', () => {
  it('stores the order, keeps the ids of kept lectures and placements, and removes what is missing', async () => {
    const id = await newCourse()
    const [a, b, d] = (await Promise.all([published(), published(), published()])).map((t) => t.lessonId) as [
      string,
      string,
      string,
    ]
    const first = [lecture([a], undefined, 'One'), lecture([b], undefined, 'Two'), lecture([d], undefined, 'Three')]
    expect((await arrange(c.member, id, first)).code).toBeNull()
    expect(await arrangement(id)).toEqual(first)

    // Two lectures swap their lessons and their positions.
    const kept = await placementId(id, a)
    const swapped = [{ ...first[1]!, lessons: [a] }, { ...first[0]!, lessons: [b], title: 'Renamed' }, first[2]!]
    expect((await arrange(c.member, id, swapped)).code).toBeNull()
    expect(await arrangement(id)).toEqual(swapped)
    expect(await placementId(id, a)).toBe(kept)

    // The lecture that held `a` goes, and `a` moves into a new one.
    const rest = [lecture([d, a]), swapped[1]!]
    expect((await arrange(c.member, id, rest)).code).toBeNull()
    expect(await arrangement(id)).toEqual(rest)
    expect(await placementId(id, a)).toBe(kept)
    expect(await stored('lessons', { id: b })).toMatchObject({ status: 'published', is_deleted: false })

    for (const empty of [[], null]) {
      expect((await arrange(c.member, id, rest)).code).toBeNull()
      expect((await arrange(c.member, id, empty)).code).toBeNull()
      expect(await arrangement(id)).toEqual([])
    }
  })

  it('keeps the progress and the treasure of a learner', async () => {
    const id = await newCourse({ status: 'published', audience: 'everyone' })
    const [one, two] = await Promise.all([published(), published()])
    const first = [lecture([one.lessonId]), lecture([two.lessonId])]
    expect((await arrange(c.member, id, first)).code).toBeNull()
    for (const t of [one, two]) {
      for (const activity_id of [t.videoId, t.quizId]) {
        await insert('activity_progress', { member_id: c.other.id, activity_id, lesson_id: t.lessonId })
      }
    }
    const learned = async () => ({
      treasure: await stored('course_treasures', { member_id: c.other.id, course_id: id }),
      progress: (await service.from('activity_progress').select('id').eq('member_id', c.other.id).order('id')).data,
    })
    const before = await learned()
    expect(before.treasure).not.toBeNull()
    expect((await arrange(c.member, id, [lecture([two.lessonId, one.lessonId], first[1]!.id)])).code).toBeNull()
    expect(await learned()).toEqual(before)
  })

  it('refuses a lesson the owner cannot place, or one twice, names it and keeps the former arrangement', async () => {
    const id = await newCourse()
    const ok = (await published()).lessonId
    const ownShared = await draftLesson({ created_by: c.member.id })
    const otherShared = await draftLesson({ created_by: c.other.id })
    await Promise.all([share(ownShared), share(otherShared)])
    const draft = await draftLesson({ created_by: c.member.id })
    const deleted = (await lessonTree({ publishedBy: c.admin.id, deleted: true })).lessonId
    const former = [lecture([ok, ownShared])]
    expect((await arrange(c.member, id, former)).code).toBeNull()
    for (const [bad, lectures] of [
      [draft, [lecture([ok, draft])]],
      [otherShared, [lecture([otherShared])]],
      [deleted, [lecture([deleted])]],
      [ok, [lecture([ok]), lecture([ok])]],
    ] as const) {
      expect(await arrange(c.member, id, lectures)).toEqual({ code: 'ON032', detail: bad })
    }
    expect(await arrangement(id)).toEqual(former)
  })

  it('refuses a lecture of another course and one lecture twice', async () => {
    const [id, mine] = await Promise.all([newCourse(), newCourse()])
    const theirs = await newCourse({ created_by: c.other.id })
    const elsewhere = [lecture([])]
    expect((await arrange(c.member, mine, elsewhere)).code).toBeNull()
    const foreign = [lecture([])]
    expect((await arrange(c.other, theirs, foreign)).code).toBeNull()
    for (const lectureId of [elsewhere[0]!.id, foreign[0]!.id]) {
      expect((await arrange(c.member, id, [lecture([], lectureId, 'Taken')])).code).toBe('ON030')
    }
    const twice = lecture([])
    expect((await arrange(c.member, id, [twice, twice])).code).toBe('ON030')
    expect(await arrangement(id)).toEqual([])
    expect(await arrangement(mine)).toEqual(elsewhere)
    expect(await arrangement(theirs)).toEqual(foreign)
  })

  it("lets an admin arrange another member's course, whose owner alone brings shared lessons", async () => {
    const id = await newCourse()
    const open = (await published()).lessonId
    const [kept, more, third, draft] = (await Promise.all(
      [c.member, c.member, c.other, c.member].map((who) => draftLesson({ created_by: who.id })),
    )) as [string, string, string, string]
    const admins = await draftLesson({ created_by: c.admin.id })
    await Promise.all([kept, more, third, admins].map(share))
    expect((await arrange(c.member, id, [lecture([kept])])).code).toBeNull()

    const byAdmin = [lecture([open, kept, more])]
    expect((await arrange(c.admin, id, byAdmin)).code).toBeNull()
    expect(await arrangement(id)).toEqual(byAdmin)
    for (const bad of [third, admins, draft]) {
      expect(await arrange(c.admin, id, [lecture([open, bad])])).toEqual({ code: 'ON032', detail: bad })
    }
    expect(await arrangement(id)).toEqual(byAdmin)
    expect(await stored('courses', { id })).toMatchObject({ created_by: c.member.id })
  })

  it("lets an admin write lectures and placements of another member's course, and no other member", async () => {
    const id = await newCourse()
    const former = await newCaller({ is_admin: true })
    await setMember(former.id, { is_admin: false })
    const refused = [c.other, former, c.suspended, c.removed]
    const owners = await draftLesson({ created_by: c.member.id })
    const thirds = await draftLesson({ created_by: c.other.id })
    const admins = await draftLesson({ created_by: c.admin.id })
    const draft = await draftLesson({ created_by: c.member.id })
    await Promise.all([owners, thirds, admins].map(share))

    const lectureRow = { id: crypto.randomUUID(), course_id: id, title: 'L', position: 1 }
    const lectureKey = { id: lectureRow.id }
    for (const who of refused) expect(await canInsert(who, 'lectures', lectureRow, lectureKey)).toBe(false)
    expect(await canInsert(c.admin, 'lectures', lectureRow, lectureKey)).toBe(true)

    const place = (lesson_id: string) => ({ lecture_id: lectureRow.id, course_id: id, lesson_id, position: 1 })
    for (const bad of [thirds, admins, draft]) {
      expect(await canInsert(c.admin, 'lecture_lessons', place(bad), { course_id: id, lesson_id: bad })).toBe(false)
    }
    const placed = { course_id: id, lesson_id: owners }
    for (const who of refused) expect(await canInsert(who, 'lecture_lessons', place(owners), placed)).toBe(false)
    expect(await canInsert(c.admin, 'lecture_lessons', place(owners), placed)).toBe(true)

    for (const [table, key] of [
      ['lecture_lessons', placed],
      ['lectures', lectureKey],
    ] as const) {
      for (const who of refused) {
        expect(await canUpdate(who, table, key, { position: 2 })).toBe(false)
        expect(await canDelete(who, table, key)).toBe(false)
      }
      expect(await canUpdate(c.admin, table, key, { position: 2 })).toBe(true)
    }
    expect(await canDelete(c.admin, 'lecture_lessons', placed)).toBe(true)
    expect(await canDelete(c.admin, 'lectures', lectureKey)).toBe(true)
  })

  it('refuses a course member, a former admin, a non-active member and an anonymous caller', async () => {
    const id = await newCourse({ status: 'published' })
    await insert('course_members', { course_id: id, member_id: c.other.id })
    const former = [lecture([(await published()).lessonId])]
    expect((await arrange(c.member, id, former)).code).toBeNull()
    const revoked = await newCaller({ is_admin: true })
    await setMember(revoked.id, { is_admin: false })
    for (const who of [c.other, revoked, c.suspended, c.removed]) {
      expect((await arrange(who, id, [])).code).toBe('ON030')
    }
    expect((await arrange(c.anon, id, [])).code).toBe('42501')
    expect((await arrange(c.member, crypto.randomUUID(), [])).code).toBe('ON030')
    expect((await arrange(c.member, await newCourse({ is_deleted: true }), [])).code).toBe('ON030')
    expect(await arrangement(id)).toEqual(former)
  })
})

describe('set_course_cover', () => {
  const newCover = async (extra: Row = {}) =>
    (
      await insert('files', {
        purpose: 'course_cover',
        filename: 'a.png',
        media_type: 'image/png',
        size_bytes: 10,
        status: 'verified',
        verified_at: new Date().toISOString(),
        created_by: c.member.id,
        ...extra,
      })
    ).id as string
  const covers = async (id: string) => {
    const row = await stored('courses', { id })
    return [row?.cover_preset, row?.cover_file_id]
  }

  it('sets an uploaded file, a preset and no cover, each clearing the other', async () => {
    const id = await newCourse()
    const file = await newCover()
    expect(await cover(c.member, id, 'palm', null)).toBeNull()
    expect(await covers(id)).toEqual(['palm', null])
    expect(await cover(c.member, id, null, file)).toBeNull()
    expect(await covers(id)).toEqual([null, file])
    expect(await cover(c.member, id, null, null)).toBeNull()
    expect(await covers(id)).toEqual([null, null])
    expect(await cover(c.member, id, 'no-such-preset', null)).toBe('23514')
    expect(await cover(c.member, id, 'palm', file)).toBe('23514')
  })

  it('keeps a file that the course already holds', async () => {
    const id = await newCourse()
    const file = await newCover({ created_by: c.other.id })
    await service.from('courses').update({ cover_file_id: file }).eq('id', id)
    expect(await cover(c.member, id, null, file)).toBeNull()
    expect(await covers(id)).toEqual([null, file])
  })

  it('refuses a file of another member, an unverified, deleted or wrong-purpose one', async () => {
    const id = await newCourse()
    const files = await Promise.all([
      newCover({ created_by: c.other.id }),
      newCover({ status: 'pending', verified_at: null }),
      newCover({ is_deleted: true, deleted_at: new Date().toISOString() }),
      newCover({ purpose: 'slide_image' }),
    ])
    for (const file of [...files, crypto.randomUUID()]) expect(await cover(c.member, id, null, file)).toBe('ON031')
    expect(await covers(id)).toEqual([null, null])
  })

  it("lets an admin set the cover of another member's course, with the admin's own file", async () => {
    const id = await newCourse()
    const file = await newCover({ created_by: c.admin.id })
    expect(await cover(c.admin, id, 'palm', null)).toBeNull()
    expect(await covers(id)).toEqual(['palm', null])
    expect(await cover(c.admin, id, null, file)).toBeNull()
    expect(await covers(id)).toEqual([null, file])
  })

  it('refuses a member who is not the owner, and everyone for a deleted course', async () => {
    const id = await newCourse({ status: 'published' })
    await insert('course_members', { course_id: id, member_id: c.other.id })
    for (const who of [c.other, c.suspended, c.removed]) {
      expect(await cover(who, id, 'palm', null)).toBe('ON030')
    }
    expect(await cover(c.admin, await newCourse({ is_deleted: true }), 'palm', null)).toBe('ON030')
    expect(await cover(c.anon, id, 'palm', null)).toBe('42501')
    expect(await cover(c.member, await newCourse({ is_deleted: true }), 'palm', null)).toBe('ON030')
    expect(await covers(id)).toEqual([null, null])
  })
})
