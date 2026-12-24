import { describe, expect, it } from 'vitest'
import { aceOf } from '../src/rules'

describe('판의 활약', () => {
  it('가장 많이 쓰러뜨린 병사를 고르고, 같으면 먼저 온 쪽이다', () => {
    expect(aceOf([])).toBeUndefined()
    expect(aceOf([{ card: 'rifle' }])).toBeUndefined()
    expect(aceOf([{ card: 'rifle', name: '김신병', kills: 3 }, { card: 'mg', name: '문기관', kills: 7 }, { card: 'sniper', name: '이상병', kills: 7 }])).toEqual({ name: '문기관', card: 'mg', kills: 7 })
    expect(aceOf([{ card: 'rifle', kills: 1 }])?.name).toBe('소총수')
  })
})
