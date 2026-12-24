// T-144 병과 레벨과 정예 병과의 순수 계산
import { describe, expect, it } from 'vitest'
import { levelMult } from '../src/career'
import { CARD_KEYS, CARDS } from '../src/data'
import { LEVELS } from '../src/data-career'
import { stats, unitInfoRows } from '../src/rules'

describe('병과 레벨', () => {
  it('stats 한 곳에서 HP와 공격에 곱하고, 레벨 1은 지금과 완전히 같다', () => {
    for (const card of CARD_KEYS) for (let rank = 1; rank <= 4; rank++) {
      const base = stats(card, rank)
      expect(stats(card, rank, undefined, 1)).toEqual(base)
      expect(base.hp).toBe(CARDS[card].hp * 1.5 ** (rank - 1))
      for (let lv = 2; lv <= LEVELS.max; lv++) {
        expect(stats(card, rank, undefined, lv).hp).toBeCloseTo(base.hp * levelMult(lv), 8)
        expect(stats(card, rank, undefined, lv).atk).toBeCloseTo(base.atk * levelMult(lv), 8)
      }
    }
  })
  it('전투 정보창도 같은 숫자를 보여 주고, 레벨 1이면 줄이 늘지 않는다', () => {
    const unit = { card: 'rifle', rank: 3 } as const
    const rows = new Map(unitInfoRows(unit, 1, false, 1, undefined, { level: 3, wave: 1 }))
    expect(Number(rows.get('최대 HP'))).toBeCloseTo(stats('rifle', 3, undefined, 3).hp, 3)
    expect(Number(rows.get('직접 공격'))).toBeCloseTo(stats('rifle', 3, undefined, 3).atk, 3)
    expect(rows.get('병과 레벨')).toBe('Lv 3 · 공격력·HP +10%')
    expect(unitInfoRows(unit).some(([k]) => k === '병과 레벨')).toBe(false)
  })
})
