import { describe, expect, it } from 'vitest'
import { ENEMY_KEYS, LAYOUT, SCOUT } from '../src/data'
import { scoutLanes, spawnPlan } from '../src/rules'
import { createRng } from '../src/debug'
import { WAVES } from '../src/stages'

describe('정찰 보고', () => {
  it('줄마다 적 수와 가장 위험한 종류를 고르고, 빈 줄은 null이다', () => {
    const lanes = scoutLanes([{ t: 0, col: 1, type: 'infantry' }, { t: 1, col: 1, type: 'rpg' }, { t: 2, col: 1, type: 'dog' }, { t: 3, col: 4, type: 'boss' }, { t: 4, col: 4, type: 'rpg' }])
    expect(lanes).toEqual([{ type: null, n: 0 }, { type: 'rpg', n: 3 }, { type: null, n: 0 }, { type: null, n: 0 }, { type: 'boss', n: 2 }])
  })
  it('위험한 순서에 모든 적이 한 번씩 있다', () => {
    expect([...SCOUT.danger].sort()).toEqual([...ENEMY_KEYS].sort())
  })
  it('어느 웨이브든 줄의 수를 더하면 나오는 적 전부다', () => {
    const rand = createRng(11)
    WAVES.forEach((_, i) => {
      const plan = spawnPlan(i + 1, rand, i >= 6)
      const lanes = scoutLanes(plan)
      expect(lanes).toHaveLength(LAYOUT.cols)
      expect(lanes.reduce((a, l) => a + l.n, 0)).toBe(plan.length)
      for (const l of lanes) expect(l.type === null).toBe(l.n === 0)
    })
  })
})
