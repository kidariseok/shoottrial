import { afterEach, describe, expect, it } from 'vitest'
import { eliteOf } from '../src/career'
import { ELITES } from '../src/data-career'
import { eliteHow, nextElite, usableElites } from '../src/ui/elite'

// 어느 정예가 싸울 수 있는지는 다른 티켓이 바꾼다. 시험에서만 켜고 끈다
const table = ELITES as unknown as { ready: boolean }[]
const real = table.map((e) => e.ready)
const ready = (...on: number[]): void => table.forEach((e, i) => { e.ready = on.includes(i) })
afterEach(() => table.forEach((e, i) => { e.ready = real[i]! }))

describe('정예 자리(T-146)', () => {
  it('증명했고 싸울 수 있는 정예만 데려갈 수 있다', () => {
    ready(0, 1)
    expect(usableElites({ elites: ['commando', 'k9'] })).toEqual(['commando'])
    expect(usableElites({ elites: [] })).toEqual([])
    ready()
    expect(usableElites({ elites: ['commando', 'k9'] })).toEqual([])
  })
  it('자리를 건드리지 않으면 나중에 얻은 정예가 서고, 두고 가기로 하면 비어 있다', () => {
    ready(0, 1)
    expect(eliteOf({ elites: ['commando', 'shingung'] })).toBe('shingung')
    expect(eliteOf({ elites: ['commando', 'shingung'], elite: 'commando' })).toBe('commando')
    expect(eliteOf({ elites: ['commando', 'shingung'], elite: '' })).toBeNull()
  })
  it('빈자리는 아직 증명하지 못한 첫 정예와 그 전선의 조건을 말한다', () => {
    expect(nextElite({ elites: [] })).toBe('commando')
    expect(nextElite({ elites: ['commando'] })).toBe('shingung')
    expect(nextElite({ elites: ELITES.map((e) => e.id) })).toBeNull()
    expect(eliteHow('commando')).toBe('위병소에서 저지선을 하나도 잃지 않고 승리')
    expect(eliteHow('shingung')).toBe('눈마루 고지에서 저지선 3개 이상 남기고 승리')
  })
})
