import { describe, expect, it } from 'vitest'
import { AIR, CARDS, COMBAT, ENEMY_COMBAT, GRID, LAYOUT, LOB, ENEMIES, ENEMY_GUIDE, ENEMY_KEYS, type EnemyType } from '../src/data'
import { droneTarget, gunMult, isAir, knockback, pressRange, rearAllies, spawnPlan, spotted } from '../src/rules'
import { createRng } from '../src/debug'
import { NO_FOES } from '../src/stages'

// T-145 새 적(docs/tickets/T-145-new-enemies.md)
const ally = (col: number, y: number, alive = true) => ({ col, y, alive })

describe('자폭 드론', () => {
  it('하늘을 나는 적은 드론뿐이다', () => {
    expect(ENEMY_KEYS.filter(isAir)).toEqual(['drone'])
  })
  it('자기 열에서 가장 먼저 만나는 아군을 노린다. 쓰러진 아군과 다른 열은 보지 않는다', () => {
    const front = ally(2, 4.5), back = ally(2, 6.5)
    expect(droneTarget({ col: 2, y: 1 }, [back, front, ally(1, 4.5)])).toBe(front)
    expect(droneTarget({ col: 2, y: 1 }, [ally(2, 4.5, false), back])).toBe(back)
    expect(droneTarget({ col: 0, y: 1 }, [front, back])).toBeNull()
  })
  it('소총과 기관총은 더 아프고 다른 병과는 그대로다', () => {
    expect(gunMult('rifle', 'drone')).toBe(AIR.mult)
    expect(gunMult('mg', 'drone')).toBe(AIR.mult)
    expect(gunMult('sniper', 'drone')).toBe(1)
    expect(gunMult('rifle', 'infantry')).toBe(1)
  })
  it('제설병의 바람에 보병의 두 배로 밀린다', () => {
    expect(knockback('drone', 1, 1)).toBe(knockback('infantry', 1, 1) * 2)
  })
  it('드론을 넣어도 기존 종류를 뽑는 순서는 앞에 온다', () => {
    const plan = spawnPlan(1, createRng(1), false, [{ ...NO_FOES, drone: 3 }])
    expect(plan.map((e) => e.type)).toEqual(['drone', 'drone', 'drone'])
  })
})

describe('침투조', () => {
  const at = (card: 'rifle' | 'sniper' | 'signal', col: number, y: number, alive = true) => ({ card, col, y, alive })
  it('아군 2칸 안이면 들킨다. 저격수와 통신병은 4칸에서 찾아낸다', () => {
    const e = { col: 2, y: 2 }
    expect(spotted(e, [at('rifle', 2, 4.5)])).toBe(false)
    expect(spotted(e, [at('rifle', 2, 4)])).toBe(true)
    expect(spotted(e, [at('sniper', 2, 5.5)])).toBe(true)
    expect(spotted(e, [at('signal', 2, 6)])).toBe(true)
    expect(spotted(e, [at('signal', 2, 6.5)])).toBe(false)
    expect(spotted(e, [at('sniper', 2, 5.5, false)])).toBe(false)
  })
  it('앞줄을 지나쳐 가까운 열의 가장 뒷줄을 노린다', () => {
    const front = ally(2, 4.5), rear = ally(1, 6.5), far = ally(4, 6.5)
    expect(rearAllies({ col: 2, y: 3 }, [front, rear, far])).toEqual([rear])
    expect(rearAllies({ col: 2, y: 3 }, [front, ally(1, 6.5, false)])).toEqual([front])
    expect(rearAllies({ col: 0, y: 3 }, [front, far])).toEqual([])
  })
})

describe('박격포조', () => {
  it('자리를 잡은 곳에서 어느 열의 맨 뒷줄이든 닿는다', () => {
    expect(Math.hypot(LAYOUT.cols - 1, GRID.deployTop + 2.5 - LOB.top)).toBeLessThanOrEqual(ENEMIES.mortarteam.range)
    const rear = ally(4, 6.5)
    expect(rearAllies({ col: 0, y: 1 }, [ally(0, 4.5), rear], LAYOUT.cols)).toEqual([rear])
  })
  it('오래 버티면 사거리가 줄어 끝내 걸어 나온다(교착 방지)', () => {
    expect(pressRange('mortarteam', ENEMY_COMBAT.pressAfter)).toBe(ENEMIES.mortarteam.range)
    expect(pressRange('mortarteam', ENEMY_COMBAT.pressAfter + 60)).toBe(COMBAT.meleeReach)
  })
})

// 사용자 결정: 새 적마다 평범한 카드로 풀 답이 둘 이상 있다
const FRESH: EnemyType[] = ['drone', 'infiltrator', 'mortarteam']
it.each(FRESH)('%s의 안내에는 서로 다른 답이 둘 이상 있다', (k) => {
  const { tips } = ENEMY_GUIDE.text[k]
  expect(new Set(tips.map((t) => t.text)).size).toBeGreaterThanOrEqual(2)
  expect(ENEMIES[k].name.length).toBeGreaterThan(1)
  for (const t of tips) if (t.card) expect(t.text).toContain(CARDS[t.card].name)
})
