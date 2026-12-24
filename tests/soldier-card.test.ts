import { describe, expect, it } from 'vitest'
import { ABILITY, CARD_KEYS, CARDS, LAYOUT, NEW_CARDS, SOLDIER_INTRO } from '../src/data'
import { rankPerks, reachCells, supportGrant, unitInfoRows } from '../src/rules'

const on = (cells: boolean[][]) => cells.flat().filter(Boolean).length

describe('병사 소개(V2-DESIGN §6.7)', () => {
  it('12종과 정예 모두 소개할 말이 있고, 말에 숫자를 적지 않으며, 적을 실존 국가로 부르지 않는다', () => {
    expect(Object.keys(SOLDIER_INTRO).sort()).toEqual([...CARD_KEYS, 'commando', 'shingung', 'k9', 'ugv', 'heli'].sort())
    for (const card of [...CARD_KEYS, 'commando', 'shingung', 'k9', 'ugv', 'heli'] as const) {
      const { does, good, spot, row } = SOLDIER_INTRO[card]
      for (const text of [does, good, spot]) {
        expect(text.length).toBeGreaterThan(0)
        expect(text).not.toMatch(/(?<!K)\d/)
      }
      expect(row).toBeGreaterThanOrEqual(0)
      expect(row).toBeLessThan(LAYOUT.deployRows)
    }
  })

  it('직접 쏘지 않는 병과만 "이럴 때 좋다"로 보여 준다', () => {
    for (const card of CARD_KEYS) expect(!!SOLDIER_INTRO[card].helper).toBe(CARDS[card].atk === 0)
  })

  it('칸 그림은 data.ts의 사거리에서 나온다', () => {
    const at = (card: (typeof CARD_KEYS)[number], row = 0) => reachCells(card, row)
    expect(at('sniper', 2).label).toBe('판 전체')
    expect(on(at('sniper', 2).cells)).toBe(LAYOUT.cols * at('sniper').cells.length - 1)
    expect(at('rifle').label).toBe(`${CARDS.rifle.range}칸`)
    expect(at('mortar', 2).label).toBe(`${NEW_CARDS.mortar.minRange}~${CARDS.mortar.range}칸`)
    const m = at('mortar', 2)
    expect(m.cells[m.at.row - 1]![m.at.col]).toBe(false)
    expect(m.cells[m.at.row - 2]![m.at.col]).toBe(true)
    // 아군을 돕는 병과는 둘레 8칸만, 자기 칸은 뺀다
    for (const card of ['cook', 'medic', 'signal'] as const) {
      expect(at(card, 1).label).toBe(`둘레 ${CARDS[card].range}칸`)
      expect(on(at(card, 1).cells)).toBe(8)
    }
    for (const card of CARD_KEYS) expect(on(at(card, SOLDIER_INTRO[card].row).cells)).toBeGreaterThan(0)
  })

  it('계급 능력 문구는 수치 표와 같다', () => {
    for (const card of CARD_KEYS) {
      const rows = new Map(unitInfoRows({ card, rank: ABILITY.sergeant, spec: 'A' }))
      expect(rows.get('상병 능력')).toBe(rankPerks(card).corporal)
      expect(rows.get('병장 능력')).toBe(rankPerks(card).sergeant)
      expect(rankPerks(card).corporal).not.toMatch(/undefined|NaN/)
      expect(rankPerks(card).sergeant).not.toMatch(/undefined|NaN/)
    }
    expect(rankPerks('chem').sergeant).toBe('인접 아군 직접 공격 +15%')
  })
})

describe('소개에 적은 규칙이 실제 값과 같다 (T-140)', () => {
  it('박격포병의 두 칸, 통신병의 판에 한 번 K9 포격', () => {
    expect(SOLDIER_INTRO.mortar.does).toContain('두 칸보다 가까운 적은 못 쏩니다')
    expect(NEW_CARDS.mortar.minRange).toBe(2)
    const signal = [{ rank: 1, col: 0, row: 0 }]
    const first = supportGrant([], signal)
    expect(first.bonus).toBe(1)
    expect(supportGrant(first.sources, signal).bonus).toBe(0)
  })
})
