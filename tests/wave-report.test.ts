import { describe, expect, it } from 'vitest'
import { aceOf, waveReport } from '../src/rules'

describe('웨이브 정산', () => {
  it('잃은 저지선과 격파한 장갑차를 적는다', () => {
    expect(waveReport({ wave: 3, kills: 10, lost: 0, bosses: 0, supply: 5 })).toBe('3웨이브 사수\n10명 격퇴 · 저지선 그대로 · 보급 +5')
    expect(waveReport({ wave: 5, kills: 18, lost: 2, bosses: 1, supply: 9 })).toBe('5웨이브 사수 · 장갑차 격파\n18명 격퇴 · 저지선 2개 잃음 · 보급 +9')
  })
})

describe('판의 활약', () => {
  it('가장 많이 쓰러뜨린 병사를 고르고, 같으면 먼저 온 쪽이다', () => {
    expect(aceOf([])).toBeUndefined()
    expect(aceOf([{ card: 'rifle' }])).toBeUndefined()
    expect(aceOf([{ card: 'rifle', name: '김신병', kills: 3 }, { card: 'mg', name: '문기관', kills: 7 }, { card: 'sniper', name: '이상병', kills: 7 }])).toEqual({ name: '문기관', card: 'mg', kills: 7 })
    expect(aceOf([{ card: 'rifle', kills: 1 }])?.name).toBe('소총수')
  })
})
