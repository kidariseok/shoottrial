import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { AIM, BRANCHES, BRANCH_FX, CARDS, CARD_KEYS, COMMAND, COMMANDER, COVER, ENEMIES, ENGINEER, SUPPRESS, ENEMY_COMBAT, PIN, SAPPER, type EnemyType } from '../src/data'
import { suppressHit, suppressTick, activeBranches, aimStarts, attackRange, branchInterval, branchOf, downSec, gainCommand, behindSandbag, engineerReach, engineerRebuildSec, engineerRepair, engineerTarget, interval, mgDamage, orderMods, suppressAmount, unitInfoRows, commanded, commandHaste, enemyAttackStep, mgteamRange, sapperArrived, sapperGoal, spawnPlan } from '../src/rules'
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

describe('기관총사수와 공병', () => {
  it('기관총사수: 거치 사격은 모래주머니 뒤에서만 제압 ×1.5, 이동 사격은 빠르고 짧다', () => {
    const base = SUPPRESS.perHit.mg!
    expect(suppressAmount('mg')).toBe(base)
    expect(suppressAmount('mg', { spec: 'A' })).toBe(base)
    expect(suppressAmount('mg', { spec: 'A', behind: true })).toBeCloseTo(base * 1.5)
    expect(suppressAmount('mg', { spec: 'B', behind: true })).toBe(base)
    expect(suppressAmount('rifle', { spec: 'A', behind: true })).toBe(SUPPRESS.perHit.rifle)
    expect(suppressAmount('cook')).toBe(0)
    expect(suppressAmount('mg', { focused: true, mods: { ...orderMods([]), suppress: 0.5 } })).toBeCloseTo(base * 1.5 * COMMAND.focusSuppress)
    expect(interval('mg', 1, 1, false, false, 'B')).toBeCloseTo(CARDS.mg.interval * 0.8)
    expect(attackRange('mg', 'B')).toBe(CARDS.mg.range - 1)
    expect(attackRange('mg', 'A')).toBe(CARDS.mg.range)
  })

  it('방패병은 기관총사수가 쏠 때만 절반 쌓이고, 보스는 누구에게도 묶이지 않는다', () => {
    const zero = { gauge: 0, left: 0, immune: 0 }
    expect(suppressHit(zero, 'shield', 40, 'mg').state.gauge).toBe(20)
    expect(suppressHit(zero, 'infantry', 40, 'mg').state.gauge).toBe(40)
    for (const by of [...CARD_KEYS.filter((c) => c !== 'mg'), undefined]) expect(suppressHit(zero, 'shield', 999, by)).toEqual({ state: zero, triggered: false })
    expect(suppressHit(zero, 'boss', 999, 'mg')).toEqual({ state: zero, triggered: false })
    // 가득 차면 다른 적과 똑같이 멈추고, 풀린 뒤에는 똑같이 다시 쌓이지 않는 시간이 있다
    const full = suppressHit(zero, 'shield', SUPPRESS.max * 2, 'mg')
    expect(full).toEqual(suppressHit(zero, 'infantry', SUPPRESS.max, 'mg'))
    expect(suppressHit(suppressTick(full.state, SUPPRESS.sec), 'shield', 999, 'mg').triggered).toBe(false)
    expect(new Map(unitInfoRows({ card: 'mg', rank: 1 })).get('방패병 제압')).toContain('절반')
  })

  it('기관총사수 병장만 제압된 적에게 30% 더 준다', () => {
    expect(mgDamage(10, 4, true)).toBeCloseTo(13)
    expect(mgDamage(10, 4, false)).toBe(10)
    expect(mgDamage(10, 3, true)).toBe(10)
  })

  it('공병: 특기·계급이 수리량, 다시 세우는 시간, 범위를 바꾼다', () => {
    expect(engineerRepair(1)).toBe(ENGINEER.repair)
    expect(engineerRepair(2, 'A')).toBeCloseTo(ENGINEER.repair * 1.5)
    expect(engineerRepair(3, 'A')).toBeCloseTo(ENGINEER.repair * 2.25)
    expect([engineerRebuildSec(), engineerRebuildSec('A'), engineerRebuildSec('B')]).toEqual([ENGINEER.rebuildSec, ENGINEER.rebuildSec, ENGINEER.rebuildSec / 2])
    expect([1, 3, 4].map(engineerReach)).toEqual([1, 1, 2])
  })

  it('공병은 범위 안에서 가장 상한 것을 고르고, 남이 세우는 것과 멀쩡한 것은 건너뛴다', () => {
    const bag = (col: number, row: number, hp: number) => ({ col, row, hp, maxHp: 100 })
    const at = { col: 2, row: 1 }
    const [down, worn, far, whole] = [bag(1, 0, 0), bag(2, 0, 40), bag(4, 1, 0), bag(3, 0, 100)]
    const all = [whole, worn, far, down]
    expect(engineerTarget(all, at, 1, new Set())).toBe(down)
    expect(engineerTarget(all, at, 1, new Set([down]))).toBe(worn)
    expect(engineerTarget(all, at, 2, new Set([down]))).toBe(far)
    expect(engineerTarget([whole], at, 2, new Set())).toBeNull()
  })

  it('정보창이 새 보직의 수치와 계급 능력을 보여 준다', () => {
    const mg = new Map(unitInfoRows({ card: 'mg', rank: 4, spec: 'A' }))
    expect(mg.get('사거리')).toBe('5칸')
    expect(mg.get('한 발 제압')).toContain('모래주머니 뒤')
    expect(mg.has('상병 능력') && mg.has('병장 능력')).toBe(true)
    const eng = new Map(unitInfoRows({ card: 'engineer', rank: 1 }))
    expect(eng.get('다시 세우기')).toBe('6초 · HP 50%')
    expect(eng.get('작업 범위')).toBe('1칸')
  })
})

describe('병과 연계(§6.3)', () => {
  it('모든 보직이 정확히 한 병과에 들어 있다', () => {
    const all = Object.values(BRANCHES).flatMap((b) => [...b.cards])
    expect([...all].sort()).toEqual([...CARD_KEYS].sort())
    expect(branchOf('engineer')).toBe('engineers')
  })
  it('같은 병과의 다른 보직 2종부터 켜지고, 같은 보직만 여럿이면 켜지지 않는다', () => {
    expect(activeBranches(['rifle', 'rifle', 'rifle'])).toEqual([])
    expect(activeBranches(['rifle', 'sniper', 'cook'])).toEqual([])
    expect(activeBranches(['rifle', 'mg'])).toEqual(['infantry'])
    expect(activeBranches(['miner', 'blower', 'engineer', 'chem', 'medic'])).toEqual(['engineers', 'support'])
    expect(activeBranches([])).toEqual([])
  })
  it('병과마다 자기 효과만 바꾼다', () => {
    expect(suppressAmount('rifle', { branches: ['infantry'] })).toBeCloseTo(SUPPRESS.perHit.rifle! * BRANCH_FX.suppress)
    expect(suppressAmount('sniper', { branches: ['infantry'] })).toBe(SUPPRESS.perHit.sniper)
    expect(suppressAmount('rifle', { branches: ['recon'] })).toBe(SUPPRESS.perHit.rifle)
    expect([branchInterval('mortar', ['artillery']), branchInterval('antitank', ['artillery']), branchInterval('rifle', ['artillery']), branchInterval('mortar', [])]).toEqual([0.9, 0.9, 1, 1])
    const none = orderMods([])
    expect(downSec(1, false, none, ['support'])).toBeCloseTo(downSec(1, false, none) * 0.8)
    expect(gainCommand(0, 10, 0, none, ['recon'])).toBeCloseTo(gainCommand(0, 10, 0, none) * 1.2)
    expect(gainCommand(0, 0, 5, none, ['recon'])).toBe(gainCommand(0, 0, 5, none)) // 처치 보상은 그대로
  })
  it('정보창은 병과·짝·효과와, 전투 중이면 켜졌는지를 알려 준다', () => {
    const codex = new Map(unitInfoRows({ card: 'rifle', rank: 1 })).get('병과 · 보병')!
    expect(codex).toContain('기관총사수')
    expect(codex).not.toContain('꺼짐')
    expect(new Map(unitInfoRows({ card: 'rifle', rank: 1 }, 1, false, 1, [])).get('병과 · 보병')).toContain('꺼짐')
    const mortar = new Map(unitInfoRows({ card: 'mortar', rank: 1 }, 1, false, 1, ['artillery']))
    expect(mortar.get('병과 · 포병')).toContain('켜짐')
    expect(mortar.get('공격 간격')).toBe('2.7초')
  })
})
