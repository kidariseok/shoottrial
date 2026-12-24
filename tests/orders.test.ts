// T-140 작전 카드가 지금 편성에 얼마나 듣는지. 적는 숫자가 전투 규칙과 같은지 본다
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CARD_KEYS, isElite, ORDERS, type CardKey } from '../src/data'
import { AIMED, CRIT_CARDS, NO_INTERVAL, SMALL_ARMS, orderNow, type OrderState, type OrderUnit } from '../src/orders'
import { grenadeCost, orderMods } from '../src/rules'

const unit = (card: CardKey, o: Partial<OrderUnit> = {}): OrderUnit => ({ card, rank: 1, backRow: false, covered: false, ...o })
const state = (units: OrderUnit[], o: Partial<OrderState> = {}): OrderState => ({ units, mods: orderMods([]), wave: 2, support: 1, sandbags: 3, branches: [], ...o })

// units.ts의 병과별 case 묶음: [병과들, 그 안의 코드]
const code = readFileSync(new URL('../src/battle/units.ts', import.meta.url), 'utf8')
const tick = code.slice(code.indexOf('switch (a.unit.card)'))
const blocks = [...tick.matchAll(/((?:case '\w+':\s*)+)([\s\S]*?)(?=\n {6}case |\n {6}default)/g)].map((m) => ({ cards: [...m[1]!.matchAll(/'(\w+)'/g)].map((c) => c[1] as CardKey), body: m[2]! }))
const cardsWith = (hit: (body: string) => boolean) => blocks.filter((b) => hit(b.body)).flatMap((b) => b.cards).sort()

describe('작전 카드가 듣는 병사', () => {
  it('병과 목록이 전투 코드와 같다', () => {
    expect(blocks.flatMap((b) => b.cards).sort()).toEqual([...CARD_KEYS].sort())
    const soldiers = (list: readonly CardKey[]) => list.filter((c) => !isElite(c)).sort()
    expect(soldiers(SMALL_ARMS)).toEqual(cardsWith((b) => b.includes('small: true')))
    expect(soldiers(CRIT_CARDS)).toEqual(cardsWith((b) => b.includes('crit: true')))
    expect(soldiers(AIMED)).toEqual(cardsWith((b) => b.includes('shoot(a,')))
    expect(soldiers(NO_INTERVAL)).toEqual(cardsWith((b) => !b.includes('c.cd = iv')))
  })

  it('정예도 소총을 쏘면 철갑탄·급소 사격을 받고, 자주포는 포탄이라 빠진다', () => {
    for (const list of [SMALL_ARMS, CRIT_CARDS, AIMED]) expect(list.filter(isElite).sort()).toEqual(['commando', 'heli', 'shingung', 'ugv'])
    expect(orderNow('promote', state([unit('commando', { rank: 4 })]))).toBe('지금은 적용되는 병사가 없습니다')
  })

  it('모든 작전 카드에 지금 값이 있다', () => {
    for (const id of Object.keys(ORDERS)) expect(orderNow(id, state([unit('rifle')])), id).toBeTruthy()
    expect(orderNow('nope', state([]))).toBeNull()
  })

  it('듣는 병사만 세고, 없으면 없다고 적는다', () => {
    const s = state([unit('rifle', { backRow: true }), unit('mg', { covered: true }), unit('mortar', { backRow: true, rank: 4 }), unit('signal', { covered: true })])
    expect(orderNow('ap', s)).toBe('지금 2명에게 적용')
    expect(orderNow('rapid', s)).toBe('지금 3명에게 적용')
    expect(orderNow('tower', s)).toBe('지금 1명에게 적용')
    expect(orderNow('trench', s)).toBe('지금 1명에게 적용')
    expect(orderNow('plates', s)).toBe('지금 4명에게 적용')
    expect(orderNow('promote', s)).toBe('지금 3명 중 1명이 진급')
    expect(orderNow('ap', state([unit('cook')]))).toBe('지금은 적용되는 병사가 없습니다')
  })

  it('사람 수로 셀 수 없는 카드는 지금 값과 바뀐 값을 적는다', () => {
    const s = state([unit('miner')])
    expect(orderNow('liaison', s)).toBe('남은 포병대 지원 1회 → 3회')
    expect(orderNow('grenades', s)).toBe(`수류탄 지휘력 ${grenadeCost(orderMods([]))} → ${grenadeCost(orderMods(['grenades']))}`)
    expect(orderNow('convoy', s)).toBe('웨이브 기본 보급 5 → 7')
    expect(orderNow('hq', s)).toBe('지휘력 10초에 25 → 40')
    expect(orderNow('hq', state([], { branches: ['recon'] }))).toBe('지휘력 10초에 30 → 48')
    expect(orderNow('fortify', s)).toBe('모래주머니 3개의 HP 800 → 1360')
    expect(orderNow('wire', s)).toBe('지뢰 구역의 적 속도 100% → 65%')
    expect(orderNow('he', s)).toBe('지금 박격포병 0명 · 수류탄 피해 156 → 218')
  })
})
