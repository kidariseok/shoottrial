import { describe, expect, it } from 'vitest'
import { AIR, CARDS, ENEMIES, ENEMY_GUIDE, ENEMY_KEYS, type EnemyType } from '../src/data'
import { droneTarget, gunMult, isAir, knockback, spawnPlan } from '../src/rules'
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

// 사용자 결정: 새 적마다 평범한 카드로 풀 답이 둘 이상 있다
const FRESH: EnemyType[] = ['drone']
it.each(FRESH)('%s의 안내에는 서로 다른 답이 둘 이상 있다', (k) => {
  const { tips } = ENEMY_GUIDE.text[k]
  expect(new Set(tips.map((t) => t.text)).size).toBeGreaterThanOrEqual(2)
  expect(ENEMIES[k].name.length).toBeGreaterThan(1)
  for (const t of tips) if (t.card) expect(t.text).toContain(CARDS[t.card].name)
})
