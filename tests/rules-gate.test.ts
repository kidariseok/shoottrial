import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { AIM, COMMANDER, COVER, ENEMIES, ENEMY_COMBAT, PIN, SAPPER, type EnemyType } from '../src/data'
import { aimStarts, behindSandbag, commanded, commandHaste, enemyAttackStep, mgteamRange, sapperArrived, sapperGoal, spawnPlan } from '../src/rules'
import { WAVES } from '../src/stages'
import { createRng } from '../src/debug'

// T-133 위병소 묶음(docs/V2-DESIGN.md §6.2)
describe('위병소 새 적', () => {
  it('같은 시드의 출현 시각과 열은 새 적을 넣기 전과 똑같다', () => {
    // 값은 바꾸기 전 코드(f8f3ebb)에서 뽑은 지문이다. 총수나 rand 호출 순서가 바뀌면 깨진다
    const print = (wave: number) => createHash('sha1').update(JSON.stringify(spawnPlan(wave, createRng(42), wave >= 7).map((e) => [+e.t.toFixed(3), e.col]))).digest('hex').slice(0, 10)
    expect(Array.from({ length: 10 }, (_, i) => print(i + 1))).toEqual(['f19655df6b', 'e56233e29e', 'e56233e29e', '15e9907447', 'a5bf2189ca', 'b5080941d7', '94deaacbc9', '77102c2fff', '1128eb18af', 'd895a247df'])
  })

  it('기관총조는 1.2초를 다 거치한 뒤에 첫 발을 쏘고, 거치가 예고로 보인다', () => {
    const start = enemyAttackStep('mgteam', 0, 0.01, true)
    expect(start.fire).toBe(false)
    expect(aimStarts('mgteam', start.ready)).toBe(true)
    expect(enemyAttackStep('mgteam', start.ready, AIM.mgteam! - 0.05, false).fire).toBe(false)
    expect(enemyAttackStep('mgteam', start.ready, AIM.mgteam!, false).fire).toBe(true)
  })

  it('오래 버틴 기관총조는 더 다가가서 거치하고, 거치를 시작한 자리에서는 바로 풀리지 않는다', () => {
    expect(mgteamRange(0, false)).toBe(ENEMIES.mgteam.range)
    const held = ENEMY_COMBAT.pressAfter + 1
    const reach = mgteamRange(held, false)
    expect(reach).toBeLessThan(mgteamRange(held, true))
    // 거치 시간과 몇 발을 쏠 동안 사거리가 그 자리보다 길게 남는다
    expect(mgteamRange(held + AIM.mgteam! + 1, true)).toBeGreaterThan(reach)
    expect(mgteamRange(999, false)).toBe(mgteamRange(999, true))
  })

  it('모래주머니 바로 뒤 두 줄만 사격 방해를 피한다', () => {
    const bag = { col: 2, y: 4, hp: 100 }
    expect(behindSandbag([bag], { col: 2, y: 4.5 })).toBe(true)
    expect(behindSandbag([bag], { col: 2, y: 4 + COVER.allyReach })).toBe(true)
    expect(behindSandbag([bag], { col: 2, y: 6.5 })).toBe(false) // 너무 뒤
    expect(behindSandbag([bag], { col: 1, y: 4.5 })).toBe(false) // 옆 열
    expect(behindSandbag([{ ...bag, hp: 0 }], { col: 2, y: 4.5 })).toBe(false) // 부서짐
    expect(behindSandbag([{ ...bag, y: 5 }], { col: 2, y: 4.5 })).toBe(false) // 앞에 나와 있음
    expect(PIN.mult).toBeGreaterThan(1)
  })

  it('폭파조는 자기 열의 서 있는 모래주머니 중 가장 가까운 앞의 것으로 간다', () => {
    const near = { col: 1, y: 4, hp: 10 }
    const far = { col: 1, y: 5, hp: 10 }
    const e = { col: 1, y: 2 }
    expect(sapperGoal([far, near], e)).toBe(near)
    expect(sapperGoal([far, { ...near, hp: 0 }], e)).toBe(far)
    expect(sapperGoal([{ ...near, col: 2 }], e)).toBeNull()
    expect(sapperGoal([near], { col: 1, y: 4.2 })).toBeNull() // 지나친 것은 돌아보지 않는다
    expect(sapperArrived(near, { col: 1, y: 4 - SAPPER.gap - 0.1 })).toBe(false)
    expect(sapperArrived(near, { col: 1, y: 4 - SAPPER.gap })).toBe(true)
    expect(SAPPER.coverDmg).toBeLessThan(COVER.allyHp) // 온전한 모래주머니는 한 번에 부서지지 않는다
  })

  it('지휘관은 범위 안의 다른 적만 빠르게 하고, 보스는 빠지고, 여럿이어도 겹치지 않는다', () => {
    const at = (type: EnemyType, col: number, y: number) => ({ type, col, y })
    const chief = at('commander', 2, 2)
    const other = at('commander', 2, 3)
    const near = at('infantry', 3, 3)
    expect(commandHaste(near, [chief])).toBe(COMMANDER.haste)
    expect(commandHaste(near, [chief, other])).toBe(COMMANDER.haste)
    expect(commandHaste(at('infantry', 4, 2), [chief])).toBe(1)
    expect(commandHaste(at('boss', 2, 2), [chief])).toBe(1)
    expect(commandHaste(chief, [chief])).toBe(1)
    expect(commandHaste(chief, [chief, other])).toBe(COMMANDER.haste)
    expect(commandHaste(near, [])).toBe(1)
    expect(commanded(near, chief)).toBe(true)
  })

  it('폭파조 4, 기관총조 5, 지휘관 6웨이브부터 나오고, 처음 만나는 웨이브에는 한 종류씩만 새로 나온다', () => {
    const from = { sapper: 4, mgteam: 5, commander: 6 } as const
    for (const [k, w] of Object.entries(from) as [keyof typeof from, number][]) {
      expect(WAVES.slice(0, w - 1).every((d) => d[k] === 0)).toBe(true)
      expect(WAVES[w - 1]![k]).toBeGreaterThan(0)
    }
    // 원거리 적인 RPG병과 지정사수의 수는 새 적을 넣기 전 그대로다
    expect(WAVES.map((d) => d.rpg)).toEqual([0, 0, 2, 0, 3, 4, 5, 6, 8, 8])
    expect(WAVES.map((d) => d.marksman)).toEqual([0, 0, 0, 0, 0, 0, 2, 3, 4, 5])
  })

  it('새 적은 위병소에 닿으면 2를 깎고 겨눌 수 있는 크기다', () => {
    for (const k of ['mgteam', 'sapper', 'commander'] as const) {
      expect(ENEMIES[k].baseDmg).toBe(2)
      expect(ENEMIES[k].armor).toBe(1)
    }
  })
})
