// T-144 병과 레벨과 정예 병과의 순수 계산
import { describe, expect, it } from 'vitest'
import { levelMult } from '../src/career'
import { CARD_KEYS, CARDS, COMBAT, ELITE, ENEMIES, isElite, type EliteKey } from '../src/data'
import { LEVELS } from '../src/data-career'
import { busiestCol, flashSpot, gunMult, nextFlyer, nextRocket, rankPerks, stats, strafed, strafeLane, suppressAmount, topMult, turnTo, unitInfoRows, waveHp } from '../src/rules'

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

const ELITES: readonly EliteKey[] = ['commando', 'shingung', 'k9', 'ugv', 'heli']
describe('정예 병과의 틀', () => {
  it('보통 병과 목록(상점·해금·시너지)에 섞이지 않는다', () => {
    expect(CARD_KEYS).toHaveLength(12)
    expect(CARD_KEYS.some(isElite)).toBe(false)
    expect(ELITES.every(isElite)).toBe(true)
  })
  it('겹쳐 크지 않는 대신 웨이브마다 HP와 공격이 는다. 보통 병과는 웨이브로 자라지 않는다', () => {
    for (const card of ELITES) {
      const first = stats(card, ELITE.rank)
      expect(first.hp).toBeGreaterThanOrEqual(CARDS[card].hp)
      expect(stats(card, ELITE.rank, undefined, 1, 5).atk).toBeCloseTo(first.atk * (1 + ELITE.perWave * 4), 8)
      expect(stats(card, ELITE.rank, undefined, 1, 5).hp).toBeCloseTo(first.hp * (1 + ELITE.perWave * 4), 8)
    }
    expect(stats('rifle', 3, undefined, 1, 9)).toEqual(stats('rifle', 3))
  })
  it('정보창이 전투와 같은 숫자를 보여 주고 레벨·특기 줄이 없다', () => {
    for (const card of ELITES) {
      const rows = new Map(unitInfoRows({ card, rank: ELITE.rank }, 1, false, 1, undefined, { level: 1, wave: 4 }))
      const now = stats(card, ELITE.rank, undefined, 1, 4)
      expect(Math.abs(Number(rows.get('최대 HP')) - now.hp)).toBeLessThan(0.1)
      expect(Math.abs(Number(rows.get(card === 'k9' ? '포탄 한 발' : '직접 공격')) - now.atk)).toBeLessThan(0.1)
      expect(rows.has('병과 레벨')).toBe(false)
      expect(rankPerks(card).corporal).not.toBe('')
    }
  })
  it('보병 병과 연계의 제압 보너스를 받지 않는다', () => {
    expect(suppressAmount('commando', { branches: ['infantry'] })).toBe(suppressAmount('commando'))
  })
})

describe('특임대원의 섬광탄', () => {
  const foe = (col: number, y: number, aiming = false, hp = 10) => ({ col, y, hp, gone: false, aiming })
  const me = { col: 2, y: 7 }
  it('조준하는 적이 가장 많이 모인 곳을 고른다', () => {
    expect(flashSpot(me, [foe(0, 4), foe(0, 4.2), foe(0, 4.4), foe(3, 4, true)])).toMatchObject({ col: 3, y: 4 })
  })
  it('조준이 없으면 적이 모였을 때만 던진다', () => {
    expect(flashSpot(me, [foe(2, 4), foe(2, 4.5)])).toBeNull()
    expect(flashSpot(me, [foe(2, 4), foe(2, 4.5), foe(2, 5)])).not.toBeNull()
  })
  it('멀리 있거나 쓰러진 적은 세지 않는다', () => {
    expect(flashSpot(me, [foe(2, 7 - ELITE.commando.reach - 1, true)])).toBeNull()
    expect(flashSpot(me, [foe(2, 4, true, 0)])).toBeNull()
  })
})

describe('신궁 사수의 표적', () => {
  it('가장 먼저 닿을 로켓을 고르고, 폭파조의 폭약과 이미 닿은 것은 노리지 않는다', () => {
    expect(nextRocket([{ left: 0.3 }, { left: 0.1 }, { left: 0.2 }])).toBe(1)
    expect(nextRocket([{ left: 0 }, { left: 0.05, coverDmg: 200 }])).toBe(-1)
    expect(nextRocket([])).toBe(-1)
    expect(nextRocket([{ left: 0.1, shown: { peak: 200 } }, { left: 0.3, shown: {} }])).toBe(1) // 박격포·초소의 포탄은 못 떨어뜨린다
  })
  it('드론은 방어선에 가까운 것부터 노리고, 땅의 적은 날아다니는 적으로 치지 않는다', () => {
    const at = (type: 'drone' | 'infantry', y: number, hp = 10) => ({ col: 1, y, hp, gone: false, type })
    expect(nextFlyer([at('drone', 2), at('drone', 4), at('infantry', 6), at('drone', 5, 0)])?.y).toBe(4)
    expect(nextFlyer([{ col: 1, y: 3, hp: 10, gone: false, type: 'infantry' }])).toBeNull()
  })
})

it('유도탄 한 발은 마지막 웨이브의 드론도 떨어뜨린다', () => {
  for (let wave = 1; wave <= 10; wave++) expect(stats('shingung', ELITE.rank, undefined, 1, wave).atk * ELITE.shingung.airMult * gunMult('shingung', 'drone')).toBeGreaterThan(waveHp(ENEMIES.drone.hp, wave))
})

describe('K9 자주포반의 표적', () => {
  const foe = (col: number, y: number, hp = 10) => ({ col, y, hp, gone: false })
  it('적이 가장 많은 열, 같으면 더 앞선 적이 있는 열', () => {
    expect(busiestCol([foe(0, 1), foe(3, 2), foe(3, 1)])).toBe(3)
    expect(busiestCol([foe(0, 1), foe(3, 4)])).toBe(3)
    expect(busiestCol([foe(1, 1, 0)])).toBe(-1)
    expect(busiestCol([])).toBe(-1)
  })
})

describe('위에서 떨어지는 포탄', () => {
  it('전차의 정면 장갑을 지나치고, 다른 적에게는 그대로다', () => {
    expect(topMult('tank')).toBe(ELITE.top)
    expect(topMult('tank')).toBeGreaterThan(gunMult('heli', 'tank', true))
    for (const type of ['infantry', 'boss', 'drone'] as const) expect(topMult(type)).toBe(1)
  })
})

describe('무인전투차', () => {
  it('제설병보다 단단하고 제설병만큼 눈길을 끈다', () => {
    expect(CARDS.ugv.hp).toBeGreaterThan(CARDS.blower.hp)
    expect(ELITE.ugv.taunt).toBeGreaterThanOrEqual(COMBAT.meleeReach)
  })
  it('포탑은 가까운 쪽으로 돌고 지나치지 않는다', () => {
    expect(turnTo(0, 1, 0.4)).toBeCloseTo(0.4)
    expect(turnTo(0.9, 1, 0.4)).toBe(1)
    expect(turnTo(3, -3, 0.1)).toBeCloseTo(3.1)
  })
})

describe('항공 관제관의 헬기', () => {
  const foe = (col: number, y: number, o: { type?: 'infantry' | 'tank'; aiming?: boolean; hp?: number } = {}) => ({ col, y, hp: 10, gone: false, type: 'infantry' as 'infantry' | 'tank', aiming: false, ...o })
  it('적이 가장 많은 두 열 사이로 지나가고, 적이 드물면 아껴 둔다', () => {
    expect(strafeLane([foe(0, 1), foe(3, 1), foe(4, 2), foe(4, 3), foe(3, 3)])).toBe(3.5)
    expect(strafeLane([foe(0, 1), foe(4, 2)])).toBeNull()
    expect(strafeLane([])).toBeNull()
  })
  it('여럿이 조준하거나 우두머리가 있으면 적이 적어도 부른다', () => {
    expect(strafeLane([foe(0, 1, { aiming: true }), foe(1, 2, { aiming: true })])).toBe(0.5)
    expect(strafeLane([foe(0, 1, { aiming: true })])).toBeNull()
    expect(strafeLane([foe(2, 1, { type: 'tank' })])).not.toBeNull()
  })
  it('한 번 지나갈 때 길 위의 적이 빠짐없이 한 번씩만 맞는다', () => {
    const foes = [0.1, 1.3, 2.75, 4, 6.9].map((y) => foe(2, y)), off = foe(4, 3), done = new Set<(typeof foes)[number]>()
    const hits: unknown[] = []
    for (let y = 7; y >= 0; y -= ELITE.heli.step) for (const f of strafed([...foes, off], 1.5, y, done)) { done.add(f); hits.push(f) }
    expect(hits).toHaveLength(foes.length)
    expect(done.has(off)).toBe(false)
  })
})
