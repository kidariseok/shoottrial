import { describe, expect, it } from 'vitest'
import { blizzardSoon, gasPlan, laneWalk, newEnemies, nextUnlock, spawnPlan, windOf } from '../src/rules'
import { FRONTS, FRONT_UNLOCKS } from '../src/data-career'
import { GRID, LAYOUT, UNLOCK } from '../src/data'
import { createRng } from '../src/debug'
import { BLIZZARD, RUBBLE, stageOf, NO_FOES, STAGES, WAVES } from '../src/stages'

// T-141 전선마다의 판(docs/V2-DESIGN.md §6.9)
describe('전선의 표를 읽는다', () => {
  const waves = [{ ...NO_FOES, dog: 3, gas: 2 }]

  it('표를 넘기면 그 표로 출현과 화학탄을 정한다', () => {
    const plan = spawnPlan(1, createRng(1), false, waves)
    expect(plan.map((e) => e.type)).toEqual(['dog', 'dog', 'dog'])
    expect(gasPlan(1, plan, createRng(1), 0, waves)).toHaveLength(2)
    expect(newEnemies(1, [], waves)).toEqual(['dog'])
    expect(spawnPlan(2, createRng(1), false, waves)).toEqual([])
  })

  it('표를 넘기지 않으면 위병소다', () => {
    for (let w = 1; w <= WAVES.length; w++) expect(spawnPlan(w, createRng(w), w >= 7)).toEqual(spawnPlan(w, createRng(w), w >= 7, stageOf(0).waves))
    expect(stageOf(0)).toMatchObject({ waves: WAVES, rubble: RUBBLE, weather: 'none' })
  })

  it('아직 없는 전선은 위병소 판을 쓴다', () => {
    expect(stageOf(STAGES.length)).toBe(STAGES[0])
  })
})

describe('눈마루 고지', () => {
  const hill = stageOf(FRONTS.findIndex((f) => f.id === 'hill'))

  it('웨이브 10개, 깃발은 5·10, 눈이 온다', () => {
    expect(hill.waves).toHaveLength(10)
    expect(hill.waves.flatMap((w, i) => (w.flag ? [i + 1] : []))).toEqual([5, 10])
    expect(hill.weather).toBe('snow')
  })

  it('엄폐물이 위병소보다 많고 자리가 모두 다르며 판 안에 있다', () => {
    expect(hill.rubble.length).toBeGreaterThan(RUBBLE.length)
    for (const [c, y] of hill.rubble) {
      expect(c >= 0 && c < LAYOUT.cols && y > 0 && y < 4).toBe(true)
      expect(RUBBLE.some(([a, b]) => a === c && b === y)).toBe(false)
    }
  })

  it('눈보라는 정해진 웨이브에만 불고 위병소에는 불지 않는다', () => {
    expect(hill.waves.map((_, i) => windOf(hill, i + 1) !== windOf(hill, 1))).toEqual([false, false, false, true, false, false, true, false, true, false])
    expect(windOf(hill, 4)).toBe(BLIZZARD)
    for (let w = 1; w <= 10; w++) expect(windOf(stageOf(0), w)).toEqual({ walk: 1, fire: 1 })
  })

  it('눈보라는 바로 앞 준비 단계에서 미리 알린다. 부는 웨이브의 준비에서는 지금이라고 알린다', () => {
    expect([2, 3, 4, 5].map((w) => blizzardSoon(hill, w))).toEqual([null, 'next', 'now', null])
    expect(blizzardSoon(stageOf(0), 4)).toBeNull()
  })
})

describe('안개천 교량', () => {
  const bridge = stageOf(FRONTS.findIndex((f) => f.id === 'bridge'))
  const outer = [0, LAYOUT.cols - 1]

  it('웨이브 10개, 깃발은 5·10, 비가 온다. 박격포조와 전차가 처음 나온다', () => {
    expect(bridge.waves).toHaveLength(10)
    expect(bridge.waves.flatMap((w, i) => (w.flag ? [i + 1] : []))).toEqual([5, 10])
    expect(bridge.weather).toBe('rain')
    const kinds = ['mortarteam', 'tank'] as const
    for (const k of kinds) expect(STAGES.slice(0, 2).some((s) => s.waves.some((w) => w[k] > 0))).toBe(false)
    expect(kinds.map((k) => bridge.waves.findIndex((w) => w[k] > 0) + 1)).toEqual([3, 5])
  })

  it('강물에는 숨을 곳이 없고 다리 위에만 엄폐물이 있다', () => {
    expect(bridge.rubble.length).toBeGreaterThan(0)
    for (const [c] of bridge.rubble) expect(outer).not.toContain(c)
  })

  it('물속에서는 느리고 다리 위에서는 빠르다. 뭍에 오르거나 하늘을 날면 그대로다', () => {
    for (let col = 0; col < LAYOUT.cols; col++) {
      const walk = laneWalk(bridge.lanes, { type: 'infantry', col, y: 1 })
      expect(outer.includes(col) ? walk < 1 : walk > 1).toBe(true)
      expect(laneWalk(bridge.lanes, { type: 'infantry', col, y: GRID.deployTop })).toBe(1)
      expect(laneWalk(bridge.lanes, { type: 'drone', col, y: 1 })).toBe(1)
      for (const s of STAGES.slice(0, 2)) expect(laneWalk(s.lanes, { type: 'infantry', col, y: 1 })).toBe(1)
    }
  })
})

// 새 적(T-145)은 한 웨이브에 한 종류씩 처음 만난다
it('어느 전선이든 새 적은 한 웨이브에 하나씩 처음 나온다', () => {
  const fresh = ['drone', 'infiltrator', 'mortarteam', 'tank'] as const
  for (const s of STAGES) {
    const first = fresh.map((k) => s.waves.findIndex((w) => w[k] > 0)).filter((i) => i >= 0)
    expect(new Set(first).size).toBe(first.length)
  }
})

// 전선마다 5웨이브에 닿을 때마다 그 전선의 병과가 하나씩 열린다
it('전선 순서대로 하면 그 전선의 병과가 차례로 열리고, 다 열리면 멈춘다', () => {
  let have = [...UNLOCK.base]
  FRONT_UNLOCKS.forEach((cards, front) => {
    for (const want of cards) {
      expect(nextUnlock(have, front)).toBe(want)
      have = [...have, want]
    }
    expect(nextUnlock(have, front)).toBeNull()
  })
})
