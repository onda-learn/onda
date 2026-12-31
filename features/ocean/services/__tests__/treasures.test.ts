import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import en from '@/messages/en.json'
import vi from '@/messages/vi.json'
import { reefFloorOf, reefFloor, treasureIds, treasureImage, type Discovery, type TreasureId } from '../treasures'

it('covers both languages and one distinct illustration per permanent item number', () => {
  expect(treasureIds).toHaveLength(36)
  for (const messages of [en, vi]) {
    const names = treasureIds.map((id) => messages.treasureNames[id])
    expect(names.every(Boolean)).toBe(true)
    expect(new Set(names).size).toBe(36)
  }
  expect(new Set(treasureIds.map((id) => readFileSync('public' + treasureImage(id), 'base64'))).size).toBe(36)
})

// `opened` counts days: the order of opening, which is not the order of the list.
const find = (item: TreasureId | null, opened: number): Discovery => ({
  id: String(opened),
  course_id: null,
  title: null,
  item,
  created_at: '2026-01-01',
  opened_at: item && new Date(Date.UTC(2026, 0, opened)).toISOString(),
})

it('lays treasures in the order they were opened and skips unopened chests', () => {
  expect(reefFloor([])).toEqual([])
  expect(reefFloor([find('ruby', 3), find(null, 2), find('pearl', 1)])).toEqual(['pearl', 'ruby'])
})

it('lets the 21st opening replace the oldest without moving the others, even for the oldest chest', () => {
  const full = treasureIds.slice(0, 20)
  const late = find(treasureIds[20], 21)
  expect(reefFloor([...full.map((item, n) => find(item, n + 1)), late])).toEqual([late.item, ...full.slice(1)])
})

it('lays an ordered list of treasures on the same floor', () => {
  expect(reefFloorOf(treasureIds.slice(0, 21))).toEqual([treasureIds[20], ...treasureIds.slice(1, 20)])
})
