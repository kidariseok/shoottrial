import { describe, expect, it } from 'vitest'
import { levelMult, levelOf, meritOf } from '../src/career'
import { CARD_KEYS, CARDS } from '../src/data'
import { LEVELS } from '../src/data-career'
import { defaultSave, type Save } from '../src/save'
import { growthRows, trainable, trainTo } from '../src/ui/growth'
import { getShopCardInfoRows } from '../src/ui/helpers'

const make = (s: Partial<Save> = {}): Save => ({ ...defaultSave(), ...s })

describe('병과 교육(T-146)', () => {
  it('전 → 후 숫자는 레벨 배율에서 나오고, 직접 쏘지 않는 병과는 HP만 보인다', () => {
    for (const card of CARD_KEYS) {
      const rows = growthRows(card, 2)
      expect(rows.map((r) => r.name)).toEqual(CARDS[card].atk > 0 ? ['공격력', 'HP'] : ['HP'])
      const hp = rows.at(-1)!
      expect(Number(hp.now)).toBeCloseTo(CARDS[card].hp * levelMult(2), 2)
      expect(Number(hp.next)).toBeCloseTo(CARDS[card].hp * levelMult(3), 2)
    }
    expect(growthRows('rifle', LEVELS.max)[0]!.next).toBeNull()
    expect(growthRows('sniper', 1)).toEqual([{ name: '공격력', now: '60', next: '63' }, { name: 'HP', now: '70', next: '73.5' }])
  })

  it('자세한 수치 표도 교육 칸과 같은 숫자를 쓰고, 레벨 1이면 지금 표 그대로다', () => {
    for (const card of CARD_KEYS) for (let lv = 1; lv <= LEVELS.max; lv++) {
      const rows = new Map(getShopCardInfoRows(card, lv))
      expect(rows.get('최대 HP')).toBe(growthRows(card, lv).at(-1)!.now)
      if (CARDS[card].atk > 0) expect(rows.get('직접 공격')).toBe(growthRows(card, lv)[0]!.now)
    }
    expect(getShopCardInfoRows('mg', 1)).toEqual(getShopCardInfoRows('mg'))
  })

  it('같은 변경이 두 번 얹혀도 한 레벨만 오르고 유공도 한 번만 낸다', () => {
    const up = trainTo('rifle', 2)
    const once = up(make({ merit: 100 }))
    expect([levelOf(once, 'rifle'), meritOf(once)]).toEqual([2, 100 - LEVELS.cost[0]!])
    expect(up(once)).toEqual(once)
  })

  it('유공이 모자라면 그대로다', () => {
    const poor = make({ merit: LEVELS.cost[0]! - 1 })
    expect(trainTo('rifle', 2)(poor)).toEqual(poor)
  })

  it('지금 올릴 수 있는 병과만 고른다', () => {
    const s = make({ merit: 30, levels: { sniper: 2, blower: LEVELS.max } })
    expect(trainable(s, ['rifle', 'sniper', 'blower'])).toEqual(['rifle'])
    expect(trainable(make({ merit: 0 }), CARD_KEYS)).toEqual([])
  })
})
