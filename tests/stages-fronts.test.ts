import { describe, expect, it } from 'vitest'
import { gasPlan, newEnemies, spawnPlan } from '../src/rules'
import { createRng } from '../src/debug'
import { RUBBLE, stageOf, STAGES, WAVES, type WaveDef } from '../src/stages'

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
