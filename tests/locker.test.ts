import { describe, expect, it } from 'vitest'
import { MEDAL_KEYS } from '../src/data-career'
import { ITEMS, ITEM_KEYS, SLOTS, SLOT_KEYS, buyItem, freshMedals, lockerOf, markMedals, ownsItem, place, type ItemId } from '../src/data-locker'
import { ITEM_ART } from '../src/ui/locker'
import { defaultSave, parseSave, type Save } from '../src/save'

const make = (s: Partial<Save> = {}): Save => ({ ...defaultSave(), ...s })
const get = (id: ItemId) => ITEMS[id].get

describe('물건', () => {
  it('열여섯 개 이상이고, 처음부터 가진 것과 PX 물건이 각각 넷 이상이다', () => {
    expect(ITEM_KEYS.length).toBeGreaterThanOrEqual(16)
    expect(ITEM_KEYS.filter((id) => get(id) === 'start').length).toBeGreaterThanOrEqual(4)
    const px = ITEM_KEYS.flatMap((id) => { const g = get(id); return typeof g === 'object' && 'merit' in g ? [g.merit] : [] })
    expect(px.length).toBeGreaterThanOrEqual(4)
    for (const m of px) expect(m >= 10 && m <= 40).toBe(true)
  })
  it('그림이 모두 있다', () => {
    for (const id of ITEM_KEYS) expect(ITEM_ART[id], id).toContain('<')
  })
  it('전선·훈장·이야기로 얻은 것은 저장에 적지 않아도 가진 것이다', () => {
    const none = make(), all = make({ held: [10, 10, 10, 10, 10], medals: Object.fromEntries(MEDAL_KEYS.map((m) => [m, 0])), heard: ['p-eat', 'p-calendar', 'p-second', 'p-soup', 'p-ladle', 'p-rice', 'p-onion', 'p-ramen', 'p-egg', 'p-kimchi'] })
    for (const id of ITEM_KEYS) {
      const g = get(id)
      expect(ownsItem(none, id), id).toBe(g === 'start')
      expect(ownsItem(all, id), id).toBe(g === 'start' || !('merit' in g))
    }
  })
})

describe('PX', () => {
  const id = ITEM_KEYS.find((k) => { const g = ITEMS[k].get; return g !== 'start' && 'merit' in g })!
  const cost = (ITEMS[id].get as { merit: number }).merit
  it('유공이 모자라거나 이미 가졌으면 그대로다', () => {
    expect(buyItem(make(), id)).toEqual(make())
    const had = make({ merit: 100, owned: [id] })
    expect(buyItem(had, id)).toEqual(had)
    expect(buyItem(make({ merit: 100 }), 'canteen')).toEqual(make({ merit: 100 }))
  })
  it('유공이 생기기 전의 저장도 이미 막아 낸 만큼에서 뺀다', () => {
    const s = buyItem(make({ bestWave: 7 }), id)
    expect(s.merit).toBe(60 - cost)
    expect(ownsItem(s, id)).toBe(true)
  })
})

describe('자리', () => {
  it('화면 안에 있고, 훈장·물건·사진 자리가 있다', () => {
    for (const k of SLOT_KEYS) expect(SLOTS[k].x > 0 && SLOTS[k].x < 360 && SLOTS[k].y > 0 && SLOTS[k].y < 1, k).toBe(true)
    expect(new Set(SLOT_KEYS.map((k) => SLOTS[k].kind))).toEqual(new Set(['medal', 'item', 'photo']))
  })
  it('처음에도 비어 보이지 않고, 가진 것만 놓인다', () => {
    const first = lockerOf(make())
    expect(Object.keys(first).length).toBeGreaterThan(1)
    expect(lockerOf(make({ locker: { door1: 'gate', shelf1: 'nothing', shelf2: 'canteen', nowhere: 'canteen' } }))).toEqual({ shelf2: 'canteen' })
  })
  it('종류가 다른 자리에는 못 놓고, 같은 것은 한 자리에만 있다', () => {
    let s = make({ medals: { gate: 800, first: 950 } })
    s = place(s, 'door1', 'gate')
    s = place(s, 'door2', 'gate')
    expect(lockerOf(s).door1).toBeUndefined()
    expect(lockerOf(s).door2).toBe('gate')
    expect(place(s, 'shelf1', 'gate')).toEqual(s)
    expect(place(s, 'door1', 'hill')).toEqual(s)
  })
  it('뺀 자리는 새로 고침 뒤에도 비어 있다', () => {
    let s = make()
    for (const k of SLOT_KEYS) s = place(s, k, null)
    expect(lockerOf(parseSave(JSON.stringify(s)))).toEqual({})
  })
  it('새 훈장은 볼 때까지 표시가 남는다', () => {
    const s = make({ medals: { gate: 800 } })
    expect(freshMedals(s)).toEqual(['gate'])
    expect(freshMedals(parseSave(JSON.stringify(markMedals(s, ['gate']))))).toEqual([])
  })
})
