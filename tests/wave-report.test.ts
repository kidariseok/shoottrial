import { describe, expect, it } from 'vitest'
import { aceOf, waveNotice, waveReport } from '../src/rules'

describe('웨이브 정산', () => {
  it('잃은 저지선과 격파한 장갑차를 적는다', () => {
    expect(waveReport({ wave: 3, kills: 10, lost: 0, bosses: 0, supply: 5 })).toBe('3웨이브 사수\n10명 격퇴 · 저지선 그대로 · 보급 +5')
    expect(waveReport({ wave: 5, kills: 18, lost: 2, bosses: 1, supply: 9 })).toBe('5웨이브 사수 · 장갑차 격파\n18명 격퇴 · 저지선 2개 잃음 · 보급 +9')
  })
})

describe('끝 알림', () => {
  it('모두 부상이면 가장 빠른 복귀를, 아니면 남은 적을 알린다', () => {
    expect(waveNotice({ downs: [{ name: '김신병', left: 6.2 }, { name: '이상병', left: 3.1 }], left: 3 })).toBe('모두 부상 · 4초 뒤 이상병 복귀')
    expect(waveNotice({ downs: [{ name: '김신병', left: 6.2 }, { name: '이상병', left: 0 }], left: 3 })).toBe('남은 적 3명')
    expect(waveNotice({ downs: [], left: 0 })).toBe('')
    expect(waveNotice({ downs: [], left: 5 })).toBe('남은 적 5명')
    expect(waveNotice({ downs: [], left: 6 })).toBe('') // 많이 남았을 때는 띄우지 않는다
  })
})

describe('판의 활약', () => {
  it('가장 많이 쓰러뜨린 병사를 고르고, 같으면 먼저 온 쪽이다', () => {
    expect(aceOf([])).toBeUndefined()
    expect(aceOf([{ card: 'rifle' }])).toBeUndefined()
    expect(aceOf([{ card: 'rifle', name: '김신병', kills: 3 }, { card: 'mg', name: '문기관', kills: 7 }, { card: 'sniper', name: '이상병', kills: 7 }])).toEqual({ name: '문기관', card: 'mg', kills: 7 })
    expect(aceOf([{ card: 'rifle', kills: 1 }])?.name).toBe('소총수')
    // 겹쳐 진급한 병사는 합친 수로 견준다
    expect(aceOf([{ card: 'rifle', kills: 10 }, { card: 'mg', kills: 12 }, { card: 'rifle', name: '김신병', kills: 18 }])?.name).toBe('김신병')
  })
})
