import { describe, expect, it } from 'vitest'
import { blizzardSoon, gasPlan, newEnemies, nextUnlock, spawnPlan, windOf } from '../src/rules'
import { FRONTS, FRONT_UNLOCKS } from '../src/data-career'
import { LAYOUT, UNLOCK } from '../src/data'
import { createRng } from '../src/debug'
import { BLIZZARD, RUBBLE, stageOf, STAGES, WAVES, type WaveDef } from '../src/stages'

// T-141 전선마다의 판(docs/V2-DESIGN.md §6.9)
describe('전선의 표를 읽는다', () => {
  const none: WaveDef = { infantry: 0, assault: 0, shield: 0, marksman: 0, dog: 0, dogPlus: 0, rpg: 0, boss: 0, convoys: 0, gas: 0, flag: false, mgteam: 0, sapper: 0, commander: 0 }
  const waves = [{ ...none, dog: 3, gas: 2 }]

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
